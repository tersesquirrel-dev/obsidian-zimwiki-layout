import { Keymap, PaneType, Plugin, TFile, TFolder } from 'obsidian';

const SECTION = 'action-primary';

/**
 * Adds "New note" and "New sub note" to the file explorer menu of a note,
 * while `isEnabled` returns true:
 *
 * - "New note" creates an untitled note beside it, in the same folder.
 * - "New sub note" creates an untitled note inside the folder named after
 *   it, e.g. "Projects/Untitled.md" for "Projects.md", creating the folder
 *   first if needed.
 *
 * Like Obsidian's own "New note", the new note opens with its title selected
 * for renaming.
 */
export function registerNoteMenu(plugin: Plugin, isEnabled: () => boolean): void {
	const { vault, workspace } = plugin.app;

	const createNote = async (folder: TFolder, newLeaf: PaneType | boolean): Promise<void> => {
		const prefix = folder.isRoot() ? '' : `${folder.path}/`;
		let path = `${prefix}Untitled.md`;
		for (let n = 1; vault.getAbstractFileByPath(path); n++) path = `${prefix}Untitled ${n}.md`;
		const note = await vault.create(path, '');
		await workspace.getLeaf(newLeaf).openFile(note, {
			active: true,
			state: { mode: 'source' },
			eState: { rename: 'all' },
		});
	};

	/** The note's sub-page folder, created if missing; null if a file has its name. */
	const subPageFolder = async (note: TFile): Promise<TFolder | null> => {
		const path = note.path.slice(0, -`.${note.extension}`.length);
		const existing = vault.getAbstractFileByPath(path);
		if (existing) return existing instanceof TFolder ? existing : null;
		return vault.createFolder(path);
	};

	const run = (create: Promise<unknown>) => {
		create.catch((error) => {
			console.error('ZimWiki Layout: could not create note', error);
		});
	};

	plugin.registerEvent(
		workspace.on('file-menu', (menu, file, source) => {
			if (!isEnabled() || source !== 'file-explorer-context-menu') return;
			if (!(file instanceof TFile) || file.extension !== 'md') return;
			const parent = file.parent;
			if (!parent) return;

			const blocker = vault.getAbstractFileByPath(file.path.slice(0, -'.md'.length));
			const canNest = !blocker || blocker instanceof TFolder;

			menu.addItem((item) =>
				item
					.setSection(SECTION)
					.setTitle('New note')
					.setIcon('lucide-edit')
					.onClick((evt) => {
						const newLeaf = evt instanceof MouseEvent ? Keymap.isModEvent(evt) : false;
						run(createNote(parent, newLeaf));
					}),
			);
			if (!canNest) return;
			menu.addItem((item) =>
				item
					.setSection(SECTION)
					.setTitle('New sub note')
					.setIcon('lucide-file-plus')
					.onClick((evt) => {
						const newLeaf = evt instanceof MouseEvent ? Keymap.isModEvent(evt) : false;
						run(
							subPageFolder(file).then(
								(folder) => folder && createNote(folder, newLeaf),
							),
						);
					}),
			);
		}),
	);
}
