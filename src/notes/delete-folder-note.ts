import { Plugin, TAbstractFile, TFile, TFolder } from 'obsidian';

/**
 * Deletes a folder note along with its folder: when the "Projects/" folder is
 * deleted, "Projects.md" beside it is moved to the trash too, while
 * `isEnabled` returns true. In the explorer the pair is one item, so deleting
 * that item would otherwise leave the note behind as an empty page.
 *
 * Deleting the note on its own leaves the folder alone, so a single note
 * can't take a whole tree of sub-pages with it.
 */
export function registerFolderNoteDelete(plugin: Plugin, isEnabled: () => boolean): void {
	const { vault, fileManager } = plugin.app;

	const onDelete = async (file: TAbstractFile): Promise<void> => {
		if (!isEnabled() || !(file instanceof TFolder)) return;

		const note = vault.getAbstractFileByPath(`${file.path}.md`);
		if (!(note instanceof TFile)) return;
		// When a parent folder is deleted, the note goes with it.
		const parent = note.parent;
		if (!parent || vault.getAbstractFileByPath(parent.path) !== parent) return;

		await fileManager.trashFile(note);
	};

	plugin.app.workspace.onLayoutReady(() => {
		plugin.registerEvent(
			vault.on('delete', (file) => {
				onDelete(file).catch((error) => {
					console.error('ZimWiki Layout: could not delete folder note', error);
				});
			}),
		);
	});
}
