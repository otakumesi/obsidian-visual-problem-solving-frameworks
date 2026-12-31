export const FUNNEL_NARROWEST = 0.38;
const MIN_WIDTH = 260, SIDE_ROOM = 80, MIN_LABEL = 120, INSIDE_MAX = 160;

export function funnelBandBottom(width: number, stage: number, stages: number): number {
	return width * (1 - (1 - FUNNEL_NARROWEST) * ((stage + 1) / Math.max(stages, 1)));
}

export function funnelWidths(labelWidths: number[]): { width: number; labelMax: number[] } {
	const n = labelWidths.length;
	let width = Math.max(MIN_WIDTH, ...labelWidths.map((w) => Math.min(w, INSIDE_MAX) + SIDE_ROOM));
	labelWidths.forEach((w, i) => {
		width = Math.max(width, Math.min(w, MIN_LABEL) / funnelBandBottom(1, i, n));
	});
	return { width, labelMax: labelWidths.map((_, i) => funnelBandBottom(width, i, n)) };
}
