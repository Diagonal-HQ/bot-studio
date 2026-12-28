import { type Bot, type State } from "./engine";
declare const Base: typeof HTMLElement;
export declare class BotAvatar extends Base {
    #private;
    static observedAttributes: string[];
    constructor();
    /** A name, a recipe, or a recipe's JSON. */
    get bot(): Bot;
    set bot(value: Bot);
    get state(): State;
    set state(value: State);
    get size(): number;
    set size(value: number);
    /** What a screen reader says: the bot's name and state unless given; empty hides it, when text beside it says so. */
    get label(): string | null;
    set label(value: string | null);
    connectedCallback(): void;
    disconnectedCallback(): void;
    attributeChangedCallback(): void;
}
export {};
