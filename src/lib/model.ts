// Hand-written mirror of the Rust `playmakerfsm::model` JSON shape. Discriminator styles vary by
// enum (the Rust types use different serde taggings): {type,value}, {kind,value}, {kind,target},
// and plain external tagging. Each enum below documents which it uses.

export interface FsmModel {
	name: string;
	// m_Enabled of the component: a disabled one never gets Start() or Update(),
	// so its FSM stands still until something enables it
	enabled: boolean;
	start_state: string;
	events: Event[];
	global_transitions: Transition[];
	states: State[];
	variables: Variable[];
	// m_Name of the FsmTemplate this FSM was built from, if any: the states and
	// actions are then the template's, and only the name and the
	// inspector-exposed variables come from the component running it
	template_name: string | null;
}

export interface Event {
	name: string;
	is_global: boolean;
	is_system: boolean;
}

export interface Transition {
	event: string;
	to_state: string;
}

export interface State {
	name: string;
	is_start: boolean;
	// actions run one after another, each blocking until it finishes, instead of
	// all starting together on entry
	is_sequence: boolean;
	/** author-assigned PlayMaker colour group (0 = default/grey; palette index) */
	color_index: number;
	/** the state's node rect in the PlayMaker editor graph (raw authored layout) */
	position: { x: number; y: number; w: number; h: number };
	transitions: Transition[];
	actions: Action[];
}

export interface Action {
	class: string;
	custom_name: string | null;
	enabled: boolean;
	params: Param[];
}

export interface Param {
	name: string;
	type_name: string;
	value: ParamValue;
}

// tag="type", content="value"
export type ParamValue =
	| { type: 'Bool'; value: boolean }
	| { type: 'Int'; value: number }
	| { type: 'Float'; value: number }
	| { type: 'Vector'; value: number[] }
	| { type: 'PackedVar'; value: string | null }
	| { type: 'Event'; value: string | null }
	| { type: 'Str'; value: string }
	| { type: 'FsmString'; value: StrValue }
	| { type: 'Owner'; value: GoRef }
	| { type: 'Var'; value: VarValue }
	| { type: 'GameObject'; value: GoRef }
	| { type: 'Object'; value: GoRef }
	| { type: 'EventTarget'; value: EventTarget }
	| { type: 'Function'; value: Call }
	| { type: 'Template'; value: TemplateControl }
	| { type: 'Enum'; value: EnumValue }
	| { type: 'EnumMember'; value: string }
	| { type: 'Layer'; value: { index: number; name: string | null } }
	| { type: 'Array'; value: ArrayValue }
	| { type: 'Property'; value: Property }
	| { type: 'AnimCurve'; value: Curve }
	| { type: 'List'; value: Param[] }
	// ParamDataType.CustomClass: no bytes of its own, just a field count and the fields
	| { type: 'Class'; value: { class: string; fields: Param[] } }
	| { type: 'Pptr'; value: ObjectRef }
	| { type: 'Raw'; value: number[] };

// tag="kind", content="value"
export type StrValue = { kind: 'Var'; value: string } | { kind: 'Literal'; value: string };

// tag="type", content="value"
export type VarValue =
	| { type: 'Var'; value: string }
	| { type: 'Unset' }
	| { type: 'Unused' }
	| { type: 'Float'; value: number }
	| { type: 'Int'; value: number }
	| { type: 'Bool'; value: boolean }
	| { type: 'Str'; value: string }
	| { type: 'Object'; value: ObjectRef }
	| { type: 'Vector'; value: number[] }
	| { type: 'Enum'; value: number }
	| { type: 'Array'; value: ArrayValue };

// tag="kind", content="value"
export type EnumValue =
	| { kind: 'Var'; value: string }
	| { kind: 'Named'; value: { enum_name: string; value: number } }
	| { kind: 'Value'; value: number };

// tag="kind", content="value"
export type ArrayValue = { kind: 'Var'; value: string } | { kind: 'Values'; value: Value[] };

// tag="type", content="value"
export type Value =
	| { type: 'Var'; value: string }
	| { type: 'Bool'; value: boolean }
	| { type: 'Int'; value: number }
	| { type: 'Float'; value: number }
	| { type: 'Str'; value: string }
	| { type: 'Vector'; value: number[] }
	| { type: 'Enum'; value: { enum_name: string; value: number } }
	| { type: 'Object'; value: ObjectRef }
	| { type: 'Array'; value: ArrayValue };

// externally tagged: "SelfOwner" | {Var: string} | {Object: ObjectRef}
export type GoRef = 'SelfOwner' | { Var: string } | { Object: ObjectRef };

export interface ObjectRef {
	file: string | null;
	target: RefTarget;
}

// tag="kind", content="target"
export type RefTarget =
	| { kind: 'Path'; target: string }
	| { kind: 'Loose'; target: { name: string | null; id: number } }
	| { kind: 'Null' };

export interface EventTarget {
	kind: number;
	game_object: GoRef;
	fsm_name: string | null;
	fsm: ObjectRef;
	exclude_self: boolean;
	send_to_children: boolean;
}

export interface Call {
	function: string;
	parameter_type: string;
	value: Value | null;
}

export interface TemplateControl {
	template: ObjectRef;
	inputs: VarOverride[];
	outputs: VarOverride[];
	overrides: VarOverride[];
	events: [string, string][];
}

export interface VarOverride {
	variable: string;
	value: VarValue;
}

export interface Property {
	target: GoRef;
	type_name: string;
	property: string;
	set: boolean;
}

export interface Curve {
	keys: CurveKey[];
	pre_infinity: number;
	post_infinity: number;
	rotation_order: number;
}

// JSON has no NaN or ±Infinity, so the model spells them out as these strings
// (see playmakerfsm's model::float). Any float field can arrive in that form.
export type Float = number | 'NaN' | 'Infinity' | '-Infinity';

export interface CurveKey {
	time: Float;
	value: Float;
	in_slope: Float;
	out_slope: Float;
	in_weight: Float;
	out_weight: Float;
	weighted_mode: number;
}

export interface Variable {
	name: string;
	category: string;
	// exposed in the PlayMaker inspector, which is what makes it settable per
	// instance when an FSM runs a template
	show_in_inspector: boolean;
	// the variable's authored initial value (its FSM-editor default)
	value: Value;
}

// one FSM in the index. `id` is a stable per-load key (its position in the expanded list); the URL is
// built from file/game_object/name, never from an internal id.
export interface IndexEntry {
	id: number;
	file: string;
	name: string;
	/** empty for an FsmTemplate asset, which has no GameObject */
	game_object: string;
	hash: string;
	/** content hash of the owner's collider hierarchy; null if it has no colliders */
	hierarchy: string | null;
}

// out/<game>/index.json is a compact columnar format: a shared file table plus one tuple per FSM,
// `[fileIndex, name, game_object, hash, hierarchy]` — far smaller than one object-with-keys per entry.
export interface CompactIndex {
	f: string[];
	e: [number, string, string, string, (string | null)?][];
}

/** expand the compact index.json into `IndexEntry[]` (assigning each a stable `id`). */
export function expandIndex(raw: CompactIndex): IndexEntry[] {
	return raw.e.map(([fi, name, game_object, hash, hierarchy], id) => ({
		id,
		file: raw.f[fi],
		name,
		game_object,
		hash,
		hierarchy: hierarchy ?? null
	}));
}
