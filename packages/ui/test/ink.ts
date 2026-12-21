/** Ink particles currently alive under `root` (CSS module class names are unhashed in tests). */
export function particles(root: ParentNode = document): number {
	return root.querySelectorAll('.particle').length;
}
