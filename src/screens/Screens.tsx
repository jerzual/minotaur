import { InkFilters } from '@minotaur/ui';
import { useGame } from '../state';
import { CreditsDialog } from './credits/CreditsDialog';
import { OptionsDialog } from './options/OptionsDialog';
import { PauseDialog } from './pause/PauseDialog';
import { QuickMenu } from './quick-menu/QuickMenu';
import { TitleScreen } from './title/TitleScreen';
import { useEscapeToPause } from './useEscapeToPause';

/** Every screen and dialog of the game UI, over the scene. */
export function Screens() {
	const screen = useGame((state) => state.screen);
	useEscapeToPause();
	return (
		<>
			<InkFilters />
			{screen === 'title' ? <TitleScreen /> : <QuickMenu />}
			{/* Dialogs stack in the order they open; the store keeps that order. */}
			<PauseDialog />
			<OptionsDialog />
			<CreditsDialog />
		</>
	);
}
