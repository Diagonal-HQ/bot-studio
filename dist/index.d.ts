/** Everything: the engine, and the `<bot-avatar>` and `<bot-studio>` elements, which importing this registers. */
import { BotAvatar } from "./avatar";
import { BotStudio } from "./studio";
export * from "./engine";
export { BotAvatar, BotStudio };
declare global {
    interface HTMLElementTagNameMap {
        "bot-avatar": BotAvatar;
        "bot-studio": BotStudio;
    }
}
