import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
	plugins: [react()],
	test: {
		projects: [
			{
				extends: true,
				test: {
					name: 'game',
					include: ['src/**/*.spec.{ts,tsx}'],
					environment: 'jsdom',
					setupFiles: ['./test/setup.ts'],
					// Process CSS modules so class names exist in tests (unhashed, for readable selectors).
					css: {
						include: /\.module\.css$/,
						modules: { classNameStrategy: 'non-scoped' },
					},
				},
			},
			'packages/*',
		],
	},
});
