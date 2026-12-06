import { Plugin, TAbstractFile, TFile, TFolder } from 'obsidian';
import { explorerOptions } from '../explorer/options';

/**
 * How long to wait after something is deleted or moved before checking its
 * folder, so a folder being deleted with everything in it has finished going.
 */
const SETTLE_MS = 200;

export interface FolderCleanupOptions {
	/** Delete a folder's note along with the folder. */
	deleteFolderNotes: () => boolean;
	/** Remove folders left empty by a delete or move. */
	removeEmptyFolders: () => boolean;
}

function parentPath(path: string): string {
	const slash = path.lastIndexOf('/');
	return slash === -1 ? '' : path.slice(0, slash);
}

/**
 * Keeps folders tidy as pages are deleted and moved:
 *
 * - When the "Projects/" folder is deleted, "Projects.md" beside it is moved
 *   to the trash too, since the pair is one page.
 * - When a delete or move leaves a folder empty, the folder is removed, and
 *   so on up the tree until a folder still holds something. Its folder note,
 *   if any, is kept: the page just has no sub-pages any more. The vault root
 *   and the hidden folders from the settings are never removed.
 */
export function registerFolderCleanup(plugin: Plugin, options: FolderCleanupOptions): void {
	const { vault, fileManager } = plugin.app;
	/** Empty folders this removes itself, whose notes must stay. */
	const removing = new Set<string>();

	const trashFolderNote = async (folder: TFolder): Promise<void> => {
		if (removing.delete(folder.path) || !options.deleteFolderNotes()) return;
		const note = vault.getAbstractFileByPath(`${folder.path}.md`);
		if (!(note instanceof TFile)) return;
		// When a parent folder is deleted, the note goes with it.
		const parent = note.parent;
		if (!parent || vault.getAbstractFileByPath(parent.path) !== parent) return;
		await fileManager.trashFile(note);
	};

	const removeIfEmpty = async (folderPath: string): Promise<void> => {
		if (!folderPath || !options.removeEmptyFolders()) return;
		await new Promise((resolve) => window.setTimeout(resolve, SETTLE_MS));
		if (!options.removeEmptyFolders()) return;
		if (explorerOptions().hiddenFolders.includes(folderPath)) return;

		const folder = vault.getAbstractFileByPath(folderPath);
		if (!(folder instanceof TFolder) || folder.isRoot() || folder.children.length > 0) return;
		removing.add(folder.path);
		try {
			// Its delete event checks the parent in turn.
			await fileManager.trashFile(folder);
		} finally {
			// Normally cleared by the folder's own delete event.
			window.setTimeout(() => removing.delete(folder.path), SETTLE_MS);
		}
	};

	const onDelete = async (file: TAbstractFile): Promise<void> => {
		if (file instanceof TFolder) await trashFolderNote(file);
		await removeIfEmpty(parentPath(file.path));
	};

	const onRename = async (file: TAbstractFile, oldPath: string): Promise<void> => {
		const oldParent = parentPath(oldPath);
		if (oldParent !== parentPath(file.path)) await removeIfEmpty(oldParent);
	};

	const report = (error: unknown) => {
		console.error('ZimWiki Layout: could not tidy folders', error);
	};

	plugin.app.workspace.onLayoutReady(() => {
		plugin.registerEvent(vault.on('delete', (file) => onDelete(file).catch(report)));
		plugin.registerEvent(
			vault.on('rename', (file, oldPath) => onRename(file, oldPath).catch(report)),
		);
	});
}
