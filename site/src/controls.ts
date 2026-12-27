import * as kit from "../docs-kit/controls.js";

interface Field<T> extends HTMLElement {
  set(value: T): void;
}
interface Option<T extends string> {
  id: T;
  label: string;
}
interface Choice<T extends string> {
  label: string;
  options: readonly Option<T>[];
  value?: T;
  onChange(value: T): void;
}
interface Range {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  format?(value: number): string;
  onInput(value: number): void;
}
interface Text {
  label: string;
  value: string;
  placeholder?: string;
  onChange(value: string): void;
}

export const slider = kit.slider as unknown as (options: Range) => Field<number>;
export const textField = kit.textField as unknown as (options: Text) => Field<string>;
export const select = kit.select as unknown as <T extends string>(options: Choice<T>) => Field<T>;
export const segmented = kit.segmented as unknown as <T extends string>(options: Choice<T>) => Field<T>;
