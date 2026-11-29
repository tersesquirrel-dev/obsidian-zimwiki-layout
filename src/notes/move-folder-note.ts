import { Plugin, TAbstractFile, TFile, TFolder } from 'obsidian';

const NOTE_SUFFIX = '.md';

/**
 * Keeps a folder note and its folder together: when either "Projects.md" or
 * the "Projects/" folder beside it is moved or renamed, the other is moved or
 * renamed to match, while `isEnabled` returns true. Links are updated as for
 * any other rename.
 *
 * Each follow-up rename fires its own rename event, but by then the partner
 * is no longer at its old path, so the pair doesn't keep renaming each other.
 */
export function registerFolderNoteMove(plugin: Plugin, isEnabled: () => boolean): void {
	const { vault, fileManager } = plugin.app;

	/** Moves `partnerOldPath` to `partnerNewPath` if it exists and the target is free. */
	const movePartner = async (
		partnerOldPath: string,
		partnerNewPath: string,
		isPartner: (file: TAbstractFile) => boolean,
	) => {
		const partner = vault.getAbstractFileByPath(partnerOldPath);
		if (!partner || !isPartner(partner)) return;
		if (vault.getAbstractFileByPath(partnerNewPath)) return;
		await fileManager.renameFile(partner, partnerNewPath);
	};

	const onRename = async (file: TAbstractFile, oldPath: string): Promise<void> => {
		if (!isEnabled()) return;

		if (file instanceof TFolder) {
			await movePartner(
				`${oldPath}${NOTE_SUFFIX}`,
				`${file.path}${NOTE_SUFFIX}`,
				(partner) => partner instanceof TFile,
			);
		}

		if (
			file instanceof TFile &&
			oldPath.endsWith(NOTE_SUFFIX) &&
			file.path.endsWith(NOTE_SUFFIX)
		) {
			const oldFolderPath = oldPath.slice(0, -NOTE_SUFFIX.length);
			const newFolderPath = file.path.slice(0, -NOTE_SUFFIX.length);
			// A note moved into its own folder can't take the folder with it.
			if (newFolderPath.startsWith(`${oldFolderPath}/`)) return;
			await movePartner(
				oldFolderPath,
				newFolderPath,
				(partner) => partner instanceof TFolder,
			);
		}
	};

	plugin.app.workspace.onLayoutReady(() => {
		plugin.registerEvent(
			vault.on('rename', (file, oldPath) => {
				onRename(file, oldPath).catch((error) => {
					console.error('ZimWiki Layout: could not move folder note', error);
				});
			}),
		);
	});
}
