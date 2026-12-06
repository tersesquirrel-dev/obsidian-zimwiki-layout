import { Menu, MenuItem } from 'obsidian';

/*
 * Internal (undocumented) shape of a menu: its items in the order they are
 * added. Obsidian groups them by section when the menu is shown, keeping
 * this order within each section. Obsidian's own items are already in the
 * menu when "file-menu" fires. Verified against Obsidian's bundled app.js.
 */
type InternalMenuItem = MenuItem & { section?: string };

interface MenuWithItems {
	items: InternalMenuItem[];
}

/** The section of the explorer menu that holds "New note" and "New folder". */
export const NEW_SECTION = 'action-primary';

function menuItems(menu: Menu): InternalMenuItem[] | null {
	const { items } = menu as unknown as Partial<MenuWithItems>;
	return Array.isArray(items) ? items : null;
}

/**
 * Obsidian's own "New note" and "New folder" items of a folder's menu: the
 * first two items of the new section, which Obsidian adds before anything
 * else can.
 */
export function findFolderNewItems(menu: Menu): { newNote: MenuItem | null; newFolder: MenuItem | null } {
	const items = menuItems(menu)?.filter((item) => item.section === NEW_SECTION) ?? [];
	return { newNote: items[0] ?? null, newFolder: items[1] ?? null };
}

/** Removes an item from the menu. */
export function removeItem(menu: Menu, item: MenuItem): void {
	const items = menuItems(menu);
	const index = items?.indexOf(item) ?? -1;
	if (items && index !== -1) items.splice(index, 1);
}

/** Moves the last item added to `menu` to just after `after`, if it's there. */
export function moveLastItemAfter(menu: Menu, after: MenuItem): void {
	const items = menuItems(menu);
	if (!items || items.length < 2) return;
	const index = items.indexOf(after);
	if (index === -1 || index === items.length - 1) return;
	const added = items.pop();
	if (added) items.splice(index + 1, 0, added);
}

/** Obsidian's own "Delete" item: the warning item of the danger section. */
export function findDeleteItem(menu: Menu): MenuItem | null {
	return (
		menuItems(menu)?.find(
			(item) =>
				item.section === 'danger' &&
				(item as { dom?: HTMLElement }).dom?.hasClass('is-warning') === true,
		) ?? null
	);
}
