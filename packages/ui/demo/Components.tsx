import { useState, type ComponentType, type ReactNode } from 'react';
import {
	BagIcon,
	Button,
	Card,
	Checkbox,
	Dialog,
	FormField,
	GearIcon,
	HeartIcon,
	InfoIcon,
	Input,
	KeyIcon,
	MapIcon,
	Menu,
	PauseIcon,
	PlayIcon,
	Select,
	Slider,
	Spinner,
	Switch,
	Textarea,
	Tooltip,
} from '../src';
import styles from './Demo.module.css';

const menuItems = [
	{ label: 'Play', icon: <PlayIcon /> },
	{ label: 'Map', icon: <MapIcon /> },
	{ label: 'Inventory', icon: <BagIcon /> },
	{ label: 'Options', icon: <GearIcon /> },
	{ label: 'Credits', icon: <InfoIcon />, href: '#credits' },
];

type SectionComponent = ComponentType<{ title: string; children: ReactNode }>;

/** Every component of the library, in every state. */
export function Components({ Section }: { Section: SectionComponent }) {
	const [seed, setSeed] = useState('ABCD12!');
	const [volume, setVolume] = useState(60);
	const [dialog, setDialog] = useState<'pause' | 'locked' | null>(null);
	const [targeted, setTargeted] = useState(false);
	const close = () => setDialog(null);
	const seedError = /^[A-Za-z0-9]{8}$/.test(seed)
		? undefined
		: 'Exactly 8 letters or digits';

	return (
		<>
			<Section title="Button">
				<div className={styles.row}>
					<Button>Generate</Button>
					<Button href="#credits">Link</Button>
					<Button>
						<PlayIcon /> With icon
					</Button>
					<Button particleSize={[16, 28]}>Big particles</Button>
					<Button disabled>Disabled</Button>
				</div>
			</Section>

			<Section title="Card">
				<div className={styles.row}>
					<Card
						className={styles.card}
						title={<h3>Inventory</h3>}
						actions={
							<>
								<Button>Equip</Button>
								<Button>Drop</Button>
							</>
						}
					>
						<p className={styles.note}>A brass key, slightly bent.</p>
					</Card>
					<Card className={styles.card}>
						<p className={styles.note}>Content only, no title or actions.</p>
					</Card>
				</div>
			</Section>

			<Section title="Checkbox and switch">
				<div className={styles.row}>
					<Checkbox>Unchecked</Checkbox>
					<Checkbox defaultChecked>Checked</Checkbox>
					<Checkbox disabled>Disabled</Checkbox>
					<Checkbox disabled defaultChecked>
						Disabled checked
					</Checkbox>
				</div>
				<div className={styles.row}>
					<Switch>Off</Switch>
					<Switch defaultChecked>On</Switch>
					<Switch disabled>Disabled</Switch>
					<Switch disabled defaultChecked>
						Disabled on
					</Switch>
				</div>
			</Section>

			<Section title="Slider">
				<div className={styles.row}>
					<Slider
						value={volume}
						onChange={(event) => setVolume(event.target.valueAsNumber)}
					>
						Volume: {volume}
					</Slider>
					<Slider defaultValue={30} disabled>
						Disabled
					</Slider>
				</div>
			</Section>

			<Section title="Form field">
				<div className={styles.grid}>
					<FormField label="Seed" hint="8 letters or digits" error={seedError}>
						<Input
							value={seed}
							onChange={(event) => setSeed(event.target.value.toUpperCase())}
						/>
					</FormField>
					<FormField label="Name" hint="Shown on the high-score table">
						<Input placeholder="Theseus" />
					</FormField>
					<FormField label="Difficulty">
						<Select defaultValue="normal">
							<option value="easy">Easy</option>
							<option value="normal">Normal</option>
							<option value="hard">Hard</option>
						</Select>
					</FormField>
					<FormField label="Notes">
						<Textarea placeholder="Left at the third fork…" />
					</FormField>
					<FormField label="Disabled" hint="Locked during a run">
						<Input value="ABCD1234" disabled readOnly />
					</FormField>
				</div>
			</Section>

			<Section title="Spinner">
				<div className={styles.row}>
					<Spinner size={24} label="Clamped to 40" />
					<Spinner />
					<Spinner size={96} label="Generating dungeon" />
				</div>
			</Section>

			<Section title="Tooltip">
				<div className={styles.row}>
					{(['above', 'below', 'left', 'right'] as const).map((position) => (
						<Tooltip
							key={position}
							content={`Tooltip ${position}`}
							position={position}
						>
							<Button aria-label={`Tooltip ${position}`}>
								<InfoIcon /> {position}
							</Button>
						</Tooltip>
					))}
				</div>
				<p className={styles.note}>
					Controlled: the switch decides, hover and focus do nothing.
				</p>
				<div className={styles.row}>
					<Tooltip content="Locked door" open={targeted}>
						<Button aria-label="Door">
							<KeyIcon />
						</Button>
					</Tooltip>
					<Switch
						checked={targeted}
						onChange={(event) => setTargeted(event.currentTarget.checked)}
					>
						Target the door
					</Switch>
				</div>
			</Section>

			<Section title="Dialog">
				<div className={styles.row}>
					<Button onClick={() => setDialog('pause')}>Pause</Button>
					<Button onClick={() => setDialog('locked')}>Not dismissible</Button>
				</div>
				<Dialog
					open={dialog === 'pause'}
					onClose={close}
					title="Paused"
					actions={
						<>
							<Button onClick={close}>Resume</Button>
							<Tooltip content="Back to the title screen">
								<Button onClick={close}>Quit</Button>
							</Tooltip>
						</>
					}
				>
					<p>
						The minotaur waits. Escape, the corner button or the overlay close
						it.
					</p>
					<Slider
						value={volume}
						onChange={(event) => setVolume(Number(event.currentTarget.value))}
					>
						{`Volume: ${volume}%`}
					</Slider>
				</Dialog>
				<Dialog
					open={dialog === 'locked'}
					onClose={close}
					title="Generating"
					dismissible={false}
					actions={<Button onClick={close}>Done</Button>}
				>
					<Spinner label="Generating dungeon" />
				</Dialog>
			</Section>

			<Section title="Menu">
				<p className={styles.note}>
					Full circle (default) and a quarter arc for a corner menu. Items ooze
					out of the toggle and spiral to their places.
				</p>
				<div className={styles.row}>
					<Menu label="Game menu" items={menuItems} />
					<Menu
						label="Corner menu"
						items={menuItems.slice(0, 4)}
						arc={[0, 90]}
						radius={120}
					/>
				</div>
				<div className={styles.icons}>
					{[
						HeartIcon,
						KeyIcon,
						MapIcon,
						BagIcon,
						GearIcon,
						InfoIcon,
						PlayIcon,
						PauseIcon,
					].map((Icon) => (
						<Icon
							key={Icon.displayName}
							size={32}
							aria-label={Icon.displayName}
						/>
					))}
				</div>
			</Section>
		</>
	);
}
