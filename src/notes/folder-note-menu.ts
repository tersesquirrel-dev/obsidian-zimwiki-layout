import { Keymap, Menu, MenuItem, PaneType, Plugin, TFile, TFolder } from 'obsidian';

const NEW_SECTION = 'action-primary';
const DELETE_SECTION = 'danger';

/*
 * Internal (undocumented) shape of a menu: its items in the order they are
 * added. Obsidian groups them by section when the menu is shown, keeping
 * this order within each section. Obsidian's own items are already in the
 * menu when "file-menu" fires. Verified against Obsidian's bundled app.js.
 */
type InternalMenuItem = MenuItem & { section?: string; dom?: HTMLElement };

interface MenuWithItems {
	items: InternalMenuItem[];
}

/**
 * Moves the last item added to `menu` to the index `findTarget` returns
 * for the items before it. Leaves it last if the target isn't found.
 */
function moveLastItem(menu: Menu, findTarget: (items: InternalMenuItem[]) => number): void {
	const { items } = menu as unknown as Partial<MenuWithItems>;
	if (!Array.isArray(items) || items.length < 2) return;
	const target = findTarget(items.slice(0, -1));
	if (target === -1) return;
	const added = items.pop();
	if (added) items.splice(target, 0, added);
}

/** Index just after the first item of the "New note" section. */
function afterNewNote(items: InternalMenuItem[]): number {
	const first = items.findIndex((item) => item.section === NEW_SECTION);
	return first === -1 ? -1 : first + 1;
}

/** Index of Obsidian's "Delete" item: the warning item of the danger section. */
function atDelete(items: InternalMenuItem[]): number {
	return items.findIndex(
		(item) => item.section === DELETE_SECTION && item.dom?.hasClass('is-warning'),
	);
}

/**
 * Adds folder note items to the file explorer menu of a folder, while
 * `isEnabled` returns true:
 *
 * - "New folder note", right after "New note", when the folder has no note.
 *   It creates "Projects.md" beside the "Projects/" folder and opens it.
 * - "Delete folder note", right above "Delete", when it has one. It deletes
 *   only the note, asking first as Obsidian's own Delete does, and leaves the
 *   folder and its sub-pages alone.
 */
export function registerFolderNoteMenu(plugin: Plugin, isEnabled: () => boolean): void {
	const { vault, workspace, fileManager } = plugin.app;

	const createFolderNote = async (folder: TFolder, newLeaf: PaneType | boolean): Promise<void> => {
		const path = `${folder.path}.md`;
		if (vault.getAbstractFileByPath(path)) return;
		const note = await vault.create(path, '');
		await workspace.getLeaf(newLeaf).openFile(note, { active: true });
	};

	plugin.registerEvent(
		workspace.on('file-menu', (menu, file, source) => {
			if (!isEnabled() || source !== 'file-explorer-context-menu') return;
			if (!(file instanceof TFolder) || file.isRoot()) return;

			const note = vault.getAbstractFileByPath(`${file.path}.md`);
			if (note instanceof TFile) {
				menu.addItem((item) =>
					item
						.setSection(DELETE_SECTION)
						.setTitle('Delete folder note')
						.setIcon('lucide-file-x')
						.setWarning(true)
						.onClick(() => {
							fileManager.promptForDeletion(note).catch((error) => {
								console.error('ZimWiki Layout: could not delete folder note', error);
							});
						}),
				);
				moveLastItem(menu, atDelete);
				return;
			}
			if (note) return;

			menu.addItem((item) =>
				item
					.setSection(NEW_SECTION)
					.setTitle('New folder note')
					.setIcon('lucide-file-plus')
					.onClick((evt) => {
						const newLeaf = evt instanceof MouseEvent ? Keymap.isModEvent(evt) : false;
						createFolderNote(file, newLeaf).catch((error) => {
							console.error('ZimWiki Layout: could not create folder note', error);
						});
					}),
			);
			moveLastItem(menu, afterNewNote);
		}),
	);
}
