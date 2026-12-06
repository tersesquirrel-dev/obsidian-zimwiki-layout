import { Plugin, TFile, WorkspaceLeaf } from 'obsidian';

/**
 * How long to wait after a tab closes before checking the note, so Obsidian
 * has finished saving whatever was typed just before closing.
 */
const SAVE_DELAY_MS = 1000;

function isNote(file: TFile): boolean {
	return file.extension === 'md';
}

/**
 * Moves empty notes to the trash when the last tab showing them is closed or
 * switched to another note, while `isEnabled` returns true, as ZimWiki drops
 * pages with no text. A folder note's folder of sub-pages stays.
 */
export function registerEmptyNoteCleanup(plugin: Plugin, isEnabled: () => boolean): void {
	const { workspace, vault, fileManager } = plugin.app;
	const timers = new Set<number>();
	let openNotes = new Map<WorkspaceLeaf, TFile>();

	/** The note each Markdown tab shows, including tabs not loaded yet. */
	const snapshot = () => {
		const notes = new Map<WorkspaceLeaf, TFile>();
		workspace.iterateAllLeaves((leaf) => {
			const { type, state } = leaf.getViewState();
			const path = state?.file;
			if (type !== 'markdown' || typeof path !== 'string') return;
			const file = vault.getAbstractFileByPath(path);
			if (file instanceof TFile) notes.set(leaf, file);
		});
		return notes;
	};

	const isOpen = (file: TFile) => [...snapshot().values()].includes(file);

	const trashIfEmpty = async (file: TFile) => {
		if (!isEnabled() || !isNote(file)) return;
		if (vault.getAbstractFileByPath(file.path) !== file || isOpen(file)) return;
		// Only a truly empty file: even a space or a blank line counts as content.
		if ((await vault.read(file)) !== '') return;
		await fileManager.trashFile(file);
	};

	const onLayoutChange = () => {
		const current = snapshot();
		const closed = new Set<TFile>();
		for (const [leaf, file] of openNotes) {
			if (current.get(leaf) !== file) closed.add(file);
		}
		openNotes = current;
		if (!isEnabled()) return;

		for (const file of closed) {
			if (!isNote(file)) continue;
			const timer = window.setTimeout(() => {
				timers.delete(timer);
				trashIfEmpty(file).catch((error) => {
					console.error('ZimWiki Layout: could not delete empty note', error);
				});
			}, SAVE_DELAY_MS);
			timers.add(timer);
		}
	};

	workspace.onLayoutReady(() => {
		openNotes = snapshot();
		plugin.registerEvent(workspace.on('layout-change', onLayoutChange));
		// Switching a tab to another note doesn't always change the layout.
		plugin.registerEvent(workspace.on('file-open', onLayoutChange));
	});

	plugin.register(() => {
		for (const timer of timers) window.clearTimeout(timer);
		timers.clear();
	});
}
