import { Button, Dialog } from '@minotaur/ui';
import { useGame } from '../../state';
import styles from './CreditsDialog.module.css';

/** Who and what made the game. */
export function CreditsDialog() {
	const open = useGame((state) => state.dialogs.includes('credits'));
	const closeDialog = useGame((state) => state.closeDialog);

	return (
		<Dialog
			open={open}
			onClose={closeDialog}
			title="Credits"
			actions={<Button onClick={closeDialog}>Back</Button>}
		>
			<dl className={styles.credits}>
				<dt>Game</dt>
				<dd>Minotaur, a browser rogue-lite by benjilegnard</dd>
				<dt>Style</dt>
				<dd>
					Inspired by the isometric ink dungeon drawings of{' '}
					<a
						href="https://linktr.ee/ways.unseen"
						target="_blank"
						rel="noreferrer"
					>
						ways.unseen
					</a>
				</dd>
				<dt>Built with</dt>
				<dd>React, three.js, React Three Fiber and zustand</dd>
				<dt>Fonts</dt>
				<dd>Montserrat and Roboto, under the SIL Open Font License 1.1</dd>
			</dl>
		</Dialog>
	);
}
