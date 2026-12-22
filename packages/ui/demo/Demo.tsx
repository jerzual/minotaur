import { useRef, type CSSProperties, type ReactNode } from 'react';
import {
	Ink,
	InkFilters,
	setReducedMotion,
	Switch,
	useReducedMotion,
	type InkHandle,
	type InkOrigin,
	type ParticleSize,
} from '../src';
import styles from './Demo.module.css';
import { Components } from './Components';

/**
 * Dev-only gallery of @minotaur/ui (`pnpm --filter @minotaur/ui dev`).
 * Every primitive in every state, for visual checks.
 */
export function Demo() {
	const reducedMotion = useReducedMotion();

	return (
		<main className={styles.page}>
			<InkFilters />

			<header className={styles.header}>
				<h1>@minotaur/ui</h1>
				<p>
					Reduced motion: <strong>{reducedMotion ? 'on' : 'off'}</strong>
					{reducedMotion && ' (no particles)'}
				</p>
				<Switch
					onChange={(event) => setReducedMotion(event.currentTarget.checked)}
				>
					Reduce motion in the app (root attribute)
				</Switch>
			</header>

			<Section title="Tokens">
				<div className={styles.row}>
					<Swatch name="--ui-ink" />
					<Swatch name="--ui-paper" />
					<Swatch name="--ui-accent" />
				</div>
				<div className={styles.type}>
					<h2>Display: Montserrat 300</h2>
					<p>Body: Roboto 400, uppercase, 0.25em tracking</p>
				</div>
			</Section>

			<Section title="Goo filter">
				<p className={styles.note}>
					Two blobs drifting apart and back: they bridge while close. The small
					dots on the right are under 9px and must stay invisible.
				</p>
				<div className={styles.row}>
					<div className={styles.merge}>
						<span />
						<span />
					</div>
					<div className={styles.threshold}>
						{[6, 8, 10, 14, 20].map((size) => (
							<span
								key={size}
								style={{ '--size': `${size}px` } as CSSProperties}
							>
								<i />
								<small>{size}</small>
							</span>
						))}
					</div>
				</div>
			</Section>

			<Section title="Ink: center origin">
				<p className={styles.note}>
					Hover or focus a blob to emit until it leaves; the button bursts 8.
				</p>
				<div className={styles.row}>
					<Specimen origin="center" shape="pill" label="Pill" />
					<Specimen origin="center" shape="round" label="Round" />
					<Specimen
						origin="center"
						shape="pill"
						label="Big particles"
						particleSize={[16, 28]}
					/>
				</div>
			</Section>

			<Section title="Ink: edge origin">
				<p className={styles.note}>
					Particles leave the outline, along each side's outward normal.
				</p>
				<div className={styles.row}>
					<Specimen origin="edge" shape="field" label="Field" face />
					<Specimen origin="edge" shape="square" label="Box" face />
					<Specimen
						origin="edge"
						shape="field"
						label="Too small (clamped to 10px)"
						particleSize={[4, 6]}
						face
					/>
				</div>
			</Section>

			<Components Section={Section} />
		</main>
	);
}

export function Section({
	title,
	children,
}: {
	title: string;
	children: ReactNode;
}) {
	return (
		<section className={styles.section}>
			<h2>{title}</h2>
			{children}
		</section>
	);
}

function Swatch({ name }: { name: string }) {
	return (
		<figure className={styles.swatch}>
			<span style={{ background: `var(${name})` }} />
			<figcaption>{name}</figcaption>
		</figure>
	);
}

interface SpecimenProps {
	origin: InkOrigin;
	shape: 'pill' | 'round' | 'field' | 'square';
	label: string;
	particleSize?: ParticleSize;
	/** Paint a white bordered face above the blob, like form fields do. */
	face?: boolean;
}

function Specimen({ origin, shape, label, particleSize, face }: SpecimenProps) {
	const ink = useRef<InkHandle>(null);

	return (
		<figure className={styles.specimen}>
			<div
				className={`${styles.host} ${styles[shape]}`}
				tabIndex={0}
				aria-label={label}
				onPointerEnter={() => ink.current?.start()}
				onPointerLeave={() => ink.current?.stop()}
				onFocus={() => ink.current?.start()}
				onBlur={() => ink.current?.stop()}
			>
				<Ink ref={ink} origin={origin} particleSize={particleSize} />
				{face && <span className={styles.face} />}
			</div>
			<figcaption>
				{label}
				<button type="button" onClick={() => ink.current?.burst(8)}>
					Burst 8
				</button>
			</figcaption>
		</figure>
	);
}
