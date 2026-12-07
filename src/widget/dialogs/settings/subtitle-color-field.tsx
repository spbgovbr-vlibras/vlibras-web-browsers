import type { ComponentChildren } from "preact";
import { useId } from "preact/hooks";
import { getSubtitleColorByTheme, subtitleColors } from "@/common/data/subtitle-colors";
import { themeStore } from "@/common/hooks/use-theme";
import { cn } from "@/common/lib/utils";
import { setSubtitleColor } from "@/player/actions";
import { usePlayerStore } from "@/player/stores/use-player.store";
import { InlineTranslatorButton } from "@/widget/components/inline-translator-button";
import { useSettingsCtx } from "./context";

const AUTO_ID = "auto";

export const SubtitleColorField = () => {
	const onOpen = useSettingsCtx((s) => s.onOpen);
	const selectedId = usePlayerStore(
		(s) => subtitleColors.find((c) => c.identifier === s.subtitleColorIdentifier)?.identifier ?? AUTO_ID,
	);
	const labelId = useId();
	const groupName = useId();

	const handleAuto = () => setSubtitleColor(getSubtitleColorByTheme(themeStore.get().theme));

	return (
		<div role="radiogroup" aria-labelledby={labelId} className="flex flex-col gap-2">
			<span id={labelId} className="mobile:text-sm text-base">
				Cor da legenda
				<InlineTranslatorButton gloss="COR LEGENDA" label="Cor da legenda" onFinish={onOpen} />
			</span>

			<div className="flex w-full flex-wrap items-center gap-2">
				{subtitleColors.map((color) => (
					<RadioOption
						key={color.identifier}
						name={groupName}
						label={color.label ?? color.identifier}
						checked={selectedId === color.identifier}
						onSelect={() => setSubtitleColor(color)}
						className="rounded-full p-1 hover:scale-110"
					>
						<span
							aria-hidden="true"
							className="block size-4.5 rounded-full border border-foreground/40"
							style={{ backgroundColor: color.color }}
						/>
					</RadioOption>
				))}

				<RadioOption
					name={groupName}
					label="Automático"
					checked={selectedId === AUTO_ID}
					onSelect={handleAuto}
					className="h-6 gap-1 rounded-full border border-foreground/20 pr-2.5 pl-1 font-semibold text-xs hover:bg-muted"
				>
					<span
						aria-hidden="true"
						className="size-4 shrink-0 rounded-full border bg-linear-to-r from-50% from-black to-50% to-white"
					/>
					Automático
				</RadioOption>
			</div>
		</div>
	);
};

type RadioOptionProps = {
	name: string;
	label: string;
	checked: boolean;
	onSelect: () => void;
	className?: string;
	children: ComponentChildren;
};

const RadioOption = ({ name, label, checked, onSelect, className, children }: RadioOptionProps) => {
	return (
		<label className={cn("group relative flex cursor-pointer items-center transition-all", className)}>
			<input
				type="radio"
				name={name}
				checked={checked}
				onChange={onSelect}
				aria-label={label}
				className="peer sr-only"
			/>
			{children}
			<span
				aria-hidden="true"
				className={cn(
					"pointer-events-none absolute inset-0 rounded-full",
					"peer-focus-visible:outline-dashed peer-focus-visible:outline-2 peer-focus-visible:outline-foreground peer-focus-visible:outline-offset-4",
					checked && "animate-opacity ring-[3px] ring-primary",
				)}
			/>
		</label>
	);
};
