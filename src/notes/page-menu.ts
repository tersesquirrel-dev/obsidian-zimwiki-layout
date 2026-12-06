import { Keymap, Menu, PaneType, Plugin, TFile, TFolder } from 'obsidian';
import { createUntitledNote, runAction, subPageFolder, subPagePath } from './create';
import {
	NEW_SECTION,
	findDeleteItem,
	findFolderNewItems,
	moveLastItemAfter,
	removeItem,
} from './menu-items';

const modEvent = (evt: MouseEvent | KeyboardEvent) =>
	evt instanceof MouseEvent ? Keymap.isModEvent(evt) : false;

/**
 * Makes the file explorer menu treat notes and folders alike as pages,
 * while `isEnabled` returns true. Every page gets:
 *
 * - "New note": an untitled note beside the page.
 * - "New sub note": an untitled note inside the page's folder, creating the
 *   folder if needed.
 * - "Delete": the page, meaning the note, its folder and everything in the
 *   folder. Deleting a folder takes its folder note along elsewhere (see
 *   folder-cleanup.ts), so a note with a folder deletes through the folder.
 *
 * Obsidian's "New folder" is removed: folders come and go with sub notes.
 */
export function registerPageMenu(plugin: Plugin, isEnabled: () => boolean): void {
	const { app } = plugin;

	const addNewSubNote = (menu: Menu, create: (newLeaf: PaneType | boolean) => Promise<unknown>) => {
		menu.addItem((item) =>
			item
				.setSection(NEW_SECTION)
				.setTitle('New sub note')
				.setIcon('lucide-file-plus')
				.onClick((evt) => runAction(create(modEvent(evt)))),
		);
	};

	const onNoteMenu = (menu: Menu, note: TFile) => {
		const parent = note.parent;
		if (!parent) return;

		menu.addItem((item) =>
			item
				.setSection(NEW_SECTION)
				.setTitle('New note')
				.setIcon('lucide-edit')
				.onClick((evt) => runAction(createUntitledNote(app, parent, modEvent(evt)))),
		);

		const blocker = app.vault.getAbstractFileByPath(subPagePath(note));
		if (blocker && !(blocker instanceof TFolder)) return;
		addNewSubNote(menu, async (newLeaf) => {
			const folder = await subPageFolder(app, note);
			if (folder) await createUntitledNote(app, folder, newLeaf);
		});

		// A note whose folder is hidden (e.g. it holds only attachments).
		if (blocker instanceof TFolder) {
			findDeleteItem(menu)?.onClick(() =>
				runAction(app.fileManager.promptForDeletion(blocker)),
			);
		}
	};

	const onFolderMenu = (menu: Menu, folder: TFolder) => {
		const parent = folder.parent;
		const { newNote, newFolder } = findFolderNewItems(menu);
		if (newFolder) removeItem(menu, newFolder);
		if (!newNote || !parent) return;

		// Obsidian's "New note" creates inside the folder; make it a sibling.
		newNote.onClick((evt) => runAction(createUntitledNote(app, parent, modEvent(evt))));
		addNewSubNote(menu, (newLeaf) => createUntitledNote(app, folder, newLeaf));
		moveLastItemAfter(menu, newNote);
	};

	plugin.registerEvent(
		app.workspace.on('file-menu', (menu, file, source) => {
			if (!isEnabled() || source !== 'file-explorer-context-menu') return;
			if (file instanceof TFile && file.extension === 'md') onNoteMenu(menu, file);
			if (file instanceof TFolder && !file.isRoot()) onFolderMenu(menu, file);
		}),
	);
}
