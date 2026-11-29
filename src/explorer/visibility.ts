import { TAbstractFile, TFile, TFolder } from 'obsidian';
import { getNoteFolder } from './folder-notes';
import { explorerOptions } from './options';

function isInHiddenFolder(file: TAbstractFile): boolean {
	return explorerOptions().hiddenFolders.some(
		(folder) => file.path === folder || file.path.startsWith(`${folder}/`),
	);
}

function isNote(file: TAbstractFile): file is TFile {
	return file instanceof TFile && file.extension === 'md';
}

type FolderContents = 'note' | 'files' | 'empty';

/**
 * What a folder holds, looking at everything beneath it: a note, only
 * non-note files, or no files at all.
 */
function folderContents(folder: TFolder): FolderContents {
	let result: FolderContents = 'empty';
	for (const child of folder.children) {
		if (isNote(child)) return 'note';
		if (child instanceof TFile) result = 'files';
	}
	for (const child of folder.children) {
		if (!(child instanceof TFolder)) continue;
		const contents = folderContents(child);
		if (contents === 'note') return 'note';
		if (contents === 'files') result = 'files';
	}
	return result;
}

/**
 * Folders are shown unless hidden; with "show only notes" on, folders that
 * hold files but no notes (such as attachment folders) are hidden too.
 * Empty folders stay visible so newly created ones can be used.
 */
export function isVisibleFolder(folder: TFolder): boolean {
	if (isInHiddenFolder(folder)) return false;
	return !explorerOptions().showOnlyNotes || folderContents(folder) !== 'files';
}

/**
 * Whether a file or folder is shown in the file explorer. Folder notes are
 * left out because their folder represents them.
 */
export function isVisibleInExplorer(file: TAbstractFile): boolean {
	if (file instanceof TFolder) return isVisibleFolder(file);
	if (isInHiddenFolder(file)) return false;
	if (explorerOptions().showOnlyNotes && !isNote(file)) return false;
	return getNoteFolder(file) === null;
}
