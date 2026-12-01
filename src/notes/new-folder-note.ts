import { Keymap, Menu, MenuItem, PaneType, Plugin, TFolder } from 'obsidian';

const SECTION = 'action-primary';

/*
 * Internal (undocumented) shape of a menu: its items in the order they are
 * added. Obsidian groups them by section when the menu is shown, keeping
 * this order within each section. Verified against Obsidian's bundled app.js.
 */
interface MenuWithItems {
	items: (MenuItem & { section?: string })[];
}

/** Moves the last item added to `menu` to just after the first item in its section. */
function moveLastItemToSecond(menu: Menu): void {
	const { items } = menu as unknown as Partial<MenuWithItems>;
	if (!Array.isArray(items)) return;
	const first = items.findIndex((item) => item.section === SECTION);
	if (first === -1 || first === items.length - 1) return;
	const added = items.pop();
	if (added) items.splice(first + 1, 0, added);
}

/**
 * Adds "New folder note" to the file explorer menu of a folder that has no
 * folder note, while `isEnabled` returns true. It creates "Projects.md" beside
 * the "Projects/" folder and opens it. The item comes right after
 * "New note".
 */
export function registerNewFolderNote(plugin: Plugin, isEnabled: () => boolean): void {
	const { vault, workspace } = plugin.app;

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
			if (vault.getAbstractFileByPath(`${file.path}.md`)) return;

			menu.addItem((item) =>
				item
					.setSection(SECTION)
					.setTitle('New folder note')
					.setIcon('lucide-file-plus')
					.onClick((evt) => {
						const newLeaf = evt instanceof MouseEvent ? Keymap.isModEvent(evt) : false;
						createFolderNote(file, newLeaf).catch((error) => {
							console.error('ZimWiki Layout: could not create folder note', error);
						});
					}),
			);
			moveLastItemToSecond(menu);
		}),
	);
}
