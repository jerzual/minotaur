import { useState, type FormEvent } from 'react';
import Seed, { SEED_LENGTH } from '../model/Seed';
import styles from './SeedForm.module.css';

interface SeedFormProps {
	initialSeed: string;
	onGenerate: (seed: string) => void;
}

export default function SeedForm({ initialSeed, onGenerate }: SeedFormProps) {
	const [seed, setSeed] = useState(initialSeed);

	const submit = (event: FormEvent) => {
		event.preventDefault();
		onGenerate(seed);
	};

	return (
		<form className={styles.form} onSubmit={submit}>
			<label htmlFor="seed">Seed</label>
			<input
				type="text"
				id="seed"
				placeholder="ABCD1234"
				pattern="[A-Za-z0-9]{8}"
				maxLength={SEED_LENGTH}
				value={seed}
				onChange={(event) => setSeed(event.target.value.toUpperCase())}
			/>
			<button
				className={styles.reload}
				type="button"
				title="get a random seed"
				onClick={() => setSeed(Seed.randomString())}
			>
				&#x21bb;
			</button>
			<button type="submit">Generate</button>
		</form>
	);
}
