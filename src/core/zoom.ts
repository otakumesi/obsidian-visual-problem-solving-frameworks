export const MIN_FIT_SCALE = 0.5;

export function fitScale(contentWidth: number, availableWidth: number): number {
	if (contentWidth <= 0 || availableWidth <= 0 || contentWidth <= availableWidth) return 1;
	return Math.max(MIN_FIT_SCALE, Math.floor((availableWidth / contentWidth) * 100) / 100);
}
