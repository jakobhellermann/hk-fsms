import type { FsmModel, IndexEntry, ObjectRef } from './model';

/** the FsmTemplate entry called `name` in `file`, or the only one of that name when `file` is null */
export function findTemplate(
	entries: IndexEntry[],
	file: string | null,
	name: string
): IndexEntry | undefined {
	const found = entries.filter(
		(e) => e.game_object === '' && e.name === name && (file === null || e.file === file)
	);
	return found.length === 1 ? found[0] : undefined;
}

export const TEMPLATE_LINKS = Symbol('template links');
export interface TemplateLinks {
	/** link to a template referenced by a `FsmTemplateControl` of `model` */
	ref: (ref: ObjectRef, model: FsmModel) => string | undefined;
	/** link to the template the shown FSM was built from, by name */
	named: (name: string) => string | undefined;
}
