import { describe, expect, it } from 'vitest';
import type { IndexEntry } from './model';
import { findTemplate } from './templates';

const entry = (id: number, file: string, game_object: string, name: string): IndexEntry => ({
	id,
	file,
	name,
	game_object,
	hash: `h${id}`,
	hierarchy: null
});

const entries = [
	entry(0, 'fsmtemplates_assets_shared.bundle', '', 'needolin_play_sub'),
	entry(1, 'fsmtemplates_assets_shared.bundle', '', 'shared'),
	entry(2, 'fsmtemplates_assets_areacog.bundle', '', 'shared'),
	entry(3, 'heroloading_assets_all.bundle', 'Hero_Hornet', 'needolin_play_sub')
];

describe('findTemplate', () => {
	it('finds a template in its file, ignoring FSM components of the same name', () => {
		expect(findTemplate(entries, 'fsmtemplates_assets_shared.bundle', 'needolin_play_sub')).toEqual(
			entries[0]
		);
	});

	it('finds a template by name alone when it is unique', () => {
		expect(findTemplate(entries, null, 'needolin_play_sub')).toEqual(entries[0]);
	});

	it('finds nothing for a name shared by templates in several files', () => {
		expect(findTemplate(entries, null, 'shared')).toBeUndefined();
	});
});
