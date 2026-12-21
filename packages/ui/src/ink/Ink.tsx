import {
	useEffect,
	useImperativeHandle,
	useLayoutEffect,
	useRef,
	type Ref,
} from 'react';
import styles from './Ink.module.css';
import { InkEmitter } from './InkEmitter';
import {
	createParticle,
	MAX_PARTICLES,
	type InkOrigin,
	type ParticleSize,
} from './particles';
import { prefersReducedMotion } from './reducedMotion';

export interface InkHandle {
	/** Emits particles until `stop()`. */
	start(): void;
	/** Emits `count` particles, one every 90ms. */
	burst(count: number): void;
	/** Stops emitting; particles already out finish their animation. */
	stop(): void;
}

export interface InkProps {
	ref?: Ref<InkHandle>;
	/** Where particles start. */
	origin?: InkOrigin;
	/** Particle diameter range, in px; both bounds are raised to at least 10. */
	particleSize?: ParticleSize;
}

const DEFAULT_PARTICLE_SIZE: ParticleSize = [10, 18];

/**
 * Gooey ink layer: a black blob the size of its host, painted behind it, plus
 * particles that ooze out of it, all through the `goo` filter (see InkFilters).
 * Building block for the components: the host must be positioned and
 * `isolation: isolate`, and paint its own face above the blob.
 *
 * Styling hooks on the host: `--ui-ink-spread` (room for the particles, 96px),
 * `--ui-ink-radius` (blob corner radius, 0) and `--ui-ink-scale` (blob scale, 1).
 *
 * Particles are plain DOM nodes added and removed outside React, so emitting
 * never re-renders. Nothing is emitted under `prefers-reduced-motion: reduce`.
 */
export function Ink({
	ref,
	origin = 'center',
	particleSize = DEFAULT_PARTICLE_SIZE,
}: InkProps) {
	const blob = useRef<HTMLSpanElement>(null);
	const options = useRef({ origin, particleSize });
	const emitter = useRef<InkEmitter>(null);

	useLayoutEffect(() => {
		options.current = { origin, particleSize };
	}, [origin, particleSize]);

	useEffect(() => {
		const current = new InkEmitter(() => {
			if (blob.current) {
				spawnParticle(blob.current, options.current);
			}
		});
		emitter.current = current;
		return () => {
			current.stop();
			emitter.current = null;
		};
	}, []);

	useImperativeHandle(
		ref,
		() => ({
			start: () => {
				if (!prefersReducedMotion()) {
					emitter.current?.start();
				}
			},
			burst: (count) => {
				if (!prefersReducedMotion()) {
					emitter.current?.burst(count);
				}
			},
			stop: () => emitter.current?.stop(),
		}),
		[],
	);

	return (
		<span className={styles.ink} aria-hidden="true">
			<span className={styles.blob} ref={blob} />
		</span>
	);
}

function spawnParticle(
	blob: HTMLElement,
	options: { origin: InkOrigin; particleSize: ParticleSize },
): void {
	if (blob.childElementCount >= MAX_PARTICLES) {
		return;
	}
	const particle = createParticle({
		...options,
		width: blob.offsetWidth,
		height: blob.offsetHeight,
	});
	const element = document.createElement('span');
	element.className = styles.particle ?? '';
	element.style.left = `${particle.x}%`;
	element.style.top = `${particle.y}%`;
	element.style.setProperty('--angle', `${particle.angle}deg`);
	element.style.setProperty('--distance', `${particle.distance}px`);
	element.style.setProperty('--size', `${particle.size}px`);
	element.style.setProperty('--duration', `${particle.duration}ms`);
	element.addEventListener('animationend', () => element.remove(), {
		once: true,
	});
	blob.append(element);
}
