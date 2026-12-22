import { useState, type FormEvent } from 'react';
import { Button, Card, FormField, Input } from '@minotaur/ui';
import Seed, { SEED_LENGTH } from '../../scripts/model/Seed';
import { useGame } from '../../state';
import styles from './TitleScreen.module.css';

/** Characters a seed can't contain, removed as they are typed. */
const NOT_SEED_CHARS = /[^A-Z0-9]/g;

/** Title screen: pick a seed (typed, random or the day's), then play. */
export function TitleScreen() {
	const storeSeed = useGame((state) => state.seed);
	const startRun = useGame((state) => state.startRun);
	const openDialog = useGame((state) => state.openDialog);
	const [seed, setSeed] = useState(storeSeed);
	const [submitted, setSubmitted] = useState(false);
	const valid = Seed.isValid(seed);

	const play = (event: FormEvent) => {
		event.preventDefault();
		setSubmitted(true);
		if (valid) startRun(seed);
	};

	return (
		<div className={styles.screen}>
			<form className={styles.form} onSubmit={play} noValidate>
				<Card
					title={<h1 className={styles.title}>Minotaur</h1>}
					actions={
						<>
							<Button type="submit">Play</Button>
							<Button onClick={() => openDialog('options')}>Options</Button>
							<Button onClick={() => openDialog('credits')}>Credits</Button>
						</>
					}
				>
					<FormField
						label="Seed"
						hint={`${SEED_LENGTH} letters or digits; the same seed builds the same dungeon`}
						error={
							submitted && !valid
								? `Use exactly ${SEED_LENGTH} letters or digits`
								: undefined
						}
					>
						<Input
							name="seed"
							value={seed}
							maxLength={SEED_LENGTH}
							autoComplete="off"
							spellCheck={false}
							autoFocus
							onChange={(event) =>
								setSeed(
									event.target.value.toUpperCase().replace(NOT_SEED_CHARS, ''),
								)
							}
						/>
					</FormField>
					<div className={styles.seedButtons}>
						<Button onClick={() => setSeed(Seed.randomString())}>Random</Button>
						<Button onClick={() => setSeed(Seed.dailyString())}>
							Daily seed
						</Button>
					</div>
				</Card>
			</form>
		</div>
	);
}
