/** Highlights every `[data-var]` in `node` that names the same variable as the hovered one. */
export function highlightVars(node: HTMLElement) {
	let current: string | null = null;

	const set = (name: string | null) => {
		if (name === current) return;
		for (const el of node.querySelectorAll('.var-hl')) el.classList.remove('var-hl');
		current = name;
		if (name === null) return;
		for (const el of node.querySelectorAll(`[data-var="${CSS.escape(name)}"]`))
			el.classList.add('var-hl');
	};
	const over = (e: PointerEvent) => {
		const el = (e.target as Element).closest<HTMLElement>('[data-var]');
		set(el && node.contains(el) ? el.dataset.var! : null);
	};
	const leave = () => set(null);

	node.addEventListener('pointerover', over);
	node.addEventListener('pointerleave', leave);
	return () => {
		node.removeEventListener('pointerover', over);
		node.removeEventListener('pointerleave', leave);
	};
}
