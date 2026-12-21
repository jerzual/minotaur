import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
	plugins: [react()],
	test: {
		name: 'ui',
		environment: 'jsdom',
		setupFiles: ['./test/setup.ts'],
		// Process CSS modules so class names exist in tests (unhashed, for readable selectors).
		css: {
			include: /\.module\.css$/,
			modules: { classNameStrategy: 'non-scoped' },
		},
	},
});
