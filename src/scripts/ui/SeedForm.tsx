import { useState, type FormEvent } from 'react';
import Seed, { SEED_LENGTH } from '../model/Seed';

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
		<form id="seed-input" onSubmit={submit}>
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
				id="reload"
				type="button"
				title="get a random seed"
				onClick={() => setSeed(Seed.randomString())}
			>
				&#x21bb;
			</button>
			<button id="generate" type="submit">
				Generate
			</button>
		</form>
	);
}
