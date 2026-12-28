/** `<bot-studio bot="scout">`: the whole editor. Fires `input` while something moves and `change` once it settles, each
 *  with the recipe as `event.detail`. What every control means is decided in `bots/studio.blood`; the controls
 *  themselves are built from the module's catalogue, so a new part, number or style shows up here by itself. */
import { type Bot, type Recipe } from "./engine";
declare const Base: typeof HTMLElement;
export declare class BotStudio extends Base {
    #private;
    static observedAttributes: string[];
    constructor();
    /** What to save. */
    get recipe(): Recipe;
    /** The bot being edited. Setting the one already shown keeps its undo history, so a page may hand `change` back. */
    get bot(): Bot;
    set bot(value: Bot);
    undo(): void;
    redo(): void;
    connectedCallback(): void;
    disconnectedCallback(): void;
    attributeChangedCallback(name: string, _: string | null, value: string | null): void;
}
export {};
