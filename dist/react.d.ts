/** Types for the elements in React 19's JSX. Add `import type {} from "@diagonal-hq/bot-studio/react"` once, anywhere. */
import type { DetailedHTMLProps, HTMLAttributes } from "react";
import type { Bot, BotAvatar, Recipe, State } from "./core.js";
import type { BotStudio } from "./studio.js";
type Tag<T, P> = Omit<DetailedHTMLProps<HTMLAttributes<T>, T>, keyof P> & P;
declare module "react" {
    namespace JSX {
        interface IntrinsicElements {
            "bot-avatar": Tag<BotAvatar, {
                bot: Bot;
                state?: State;
                size?: number;
            }>;
            "bot-studio": Tag<BotStudio, {
                bot: Bot;
                named?: boolean;
                download?: boolean;
                onchange?: (e: CustomEvent<Recipe>) => void;
                oninput?: (e: CustomEvent<Recipe>) => void;
            }>;
        }
    }
}
export {};
