import { App, PaneType, TFile, TFolder } from 'obsidian';

/** The first unused "Untitled.md", "Untitled 1.md", ... path in the folder. */
function untitledPath(app: App, folder: TFolder): string {
	const prefix = folder.isRoot() ? '' : `${folder.path}/`;
	for (let n = 0; ; n++) {
		const path = `${prefix}Untitled${n === 0 ? '' : ` ${n}`}.md`;
		if (!app.vault.getAbstractFileByPath(path)) return path;
	}
}

/**
 * Creates an untitled note in the folder and opens it with its title
 * selected for renaming, as Obsidian's own "New note" does.
 */
export async function createUntitledNote(
	app: App,
	folder: TFolder,
	newLeaf: PaneType | boolean,
): Promise<void> {
	const note = await app.vault.create(untitledPath(app, folder), '');
	await app.workspace.getLeaf(newLeaf).openFile(note, {
		active: true,
		state: { mode: 'source' },
		eState: { rename: 'all' },
	});
}

/** The path of a note's sub-page folder, e.g. "Projects" for "Projects.md". */
export function subPagePath(note: TFile): string {
	return note.path.slice(0, -`.${note.extension}`.length);
}

/**
 * The folder of a note's sub-pages, created if missing. Null if a file
 * already has that name.
 */
export async function subPageFolder(app: App, note: TFile): Promise<TFolder | null> {
	const existing = app.vault.getAbstractFileByPath(subPagePath(note));
	if (existing) return existing instanceof TFolder ? existing : null;
	return app.vault.createFolder(subPagePath(note));
}

/** Runs a menu action, logging any failure. */
export function runAction(action: Promise<unknown>): void {
	action.catch((error) => {
		console.error('ZimWiki Layout: menu action failed', error);
	});
}
