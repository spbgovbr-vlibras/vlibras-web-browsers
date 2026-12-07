import { useMemo } from "preact/hooks";
import { Fragment } from "preact/jsx-runtime";
import { regions } from "@/common/data/regionalism";
import { getSubtitleColorByTheme } from "@/common/data/subtitle-colors";
import { useMobile, useTheme } from "@/common/hooks";
import { setSubtitleColor } from "@/player/actions";
import { playerStore, usePlayerStore } from "@/player/stores/use-player.store";
import { Button } from "@/widget/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/widget/components/ui/dialog";
import { Icon } from "@/widget/components/ui/icon";
import { Tooltip } from "@/widget/components/ui/tooltip";
import { useWidgetStore, widgetStore } from "@/widget/stores/use-widget.store";
import { SettingsProvider } from "./context";
import { SettingsOpacityField } from "./opacity-field";
import { SettingsRegionalismField } from "./regionalism-field";
import { SubtitleColorField } from "./subtitle-color-field";
import { SettingsThemeField } from "./theme-field";

type Props = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
};

export const SettingsDialog = ({ open, onOpenChange }: Props) => {
	const isMobile = useMobile();
	const region = usePlayerStore((s) => s.region);
	const opacity = useWidgetStore((s) => s.opacity);
	const subtitleColorId = usePlayerStore((s) => s.subtitleColorIdentifier);

	const { theme, setTheme } = useTheme();

	const handleReset = () => {
		const defaultRegion = regions[0];

		setTheme("light");
		playerStore.set({ region: defaultRegion });
		widgetStore.set({ opacity: 1 });
		setSubtitleColor(getSubtitleColorByTheme("light"));
	};

	const isDefaultSettings = useMemo(() => {
		const isAutoSubtitle = !subtitleColorId || subtitleColorId === "auto" || subtitleColorId === "default";
		return region.abbreviation === "BR" && opacity === 1 && theme === "light" && isAutoSubtitle;
	}, [region, opacity, theme, subtitleColorId]);

	return (
		<SettingsProvider
			data={{
				onOpen: () => onOpenChange(true),
				onClose: () => onOpenChange(false),
			}}
		>
			<Dialog open={open} onOpenChange={onOpenChange}>
				<DialogContent>
					<DialogHeader className="relative" closeProps={{ "aria-label": "Fechar configurações" }}>
						<DialogTitle icon="settings">Configurações</DialogTitle>

						{!isDefaultSettings && (
							<Fragment>
								<Tooltip
									className="-mr-1"
									align="end"
									placement="bottom"
									content="Redefinir"
									arrow={{ position: "top-right" }}
									visualOnly
								>
									<Button
										onClick={handleReset}
										aria-label="Redefinir configurações"
										variant="ghost"
										size={isMobile ? "icon-xs" : "icon-sm"}
										className="animate-move-up mobile:text-xs text-sm"
									>
										<Icon name="rotate-left" />
									</Button>
								</Tooltip>

								<div>
									<span className="absolute inset-y-0 w-px bg-border" />
								</div>
							</Fragment>
						)}
					</DialogHeader>

					<div className="space-y-2 p-4">
						<SettingsThemeField />
						<SettingsRegionalismField />
						{!__IS_EXTENSION__ && <SettingsOpacityField />}
						{!__IS_EXTENSION__ && <SubtitleColorField />}
					</div>
				</DialogContent>
			</Dialog>
		</SettingsProvider>
	);
};
