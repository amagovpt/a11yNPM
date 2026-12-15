import React from "react";
import { expect, fn, userEvent, waitFor, within } from "@storybook/test";
import { Input } from "./index";
import Documentation from './Documentation.md'
import { useDarkMode } from 'storybook-dark-mode';

export default {
  title: "components/Atoms/Input",
  component: Input,
  argTypes: {},
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: Documentation,
      },
    },
  },
};

const Template = (args) => {
  return <Input {...args} darkTheme={useDarkMode() ? "dark" : "light"} />;
};

export const Default = Template.bind({});

Default.args = {
  label: "Custom Input",
  type: "text",
  placeholder: "http(s)",
  error: "",
};

/** ARTE-71: error linked to the field (aria-invalid, aria-describedby) and announced. */
export const WithError = Template.bind({});
WithError.args = {
  id: "input-with-error",
  label: "Nome da equipa",
  type: "text",
  error: "Indique o nome da equipa.",
};
WithError.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const field = canvasElement.querySelector("input");
  await expect(field).toHaveAccessibleName("Nome da equipa");
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(field).toHaveAttribute("aria-describedby", "input-with-error-error");
  await expect(field).toHaveAccessibleDescription("Indique o nome da equipa.");
  await expect(canvasElement.querySelector("#input-with-error-error")).toHaveAttribute("aria-live", "polite");
  await userEvent.tab();
  await expect(field).toHaveFocus();
  await expect(canvas.getByText("Indique o nome da equipa.")).toBeVisible();
};

/*
 * Password toggle (T1): <button type="button"> with a dynamic name, aria-controls,
 * same-style icons, focus kept in the field for mouse and touch, caret kept for keyboard.
 * Stories set darkTheme explicitly so each state is the same in any toolbar mode.
 */
const passwordArgs = {
  id: "password",
  label: "Palavra-passe",
  type: "password",
  placeholder: "",
  showPassTextAria: "Mostrar palavra-passe",
  hidePassTextAria: "Esconder palavra-passe",
  darkTheme: "light",
};

const PasswordTemplate = ({ onSubmit, ...args }) => (
  <form
    onSubmit={(event) => {
      event.preventDefault();
      if (onSubmit) onSubmit(event);
    }}
    style={args.darkTheme === "dark" ? { background: "var(--ama-color-background-dark-darker)", padding: "1rem" } : { padding: "1rem" }}
  >
    <Input {...args} />
  </form>
);

const getToggle = (canvas) => canvas.getByRole("button");
const getPasswordField = (canvasElement) => canvasElement.querySelector("#password");

/** Hidden password (initial state). */
export const Password = PasswordTemplate.bind({});
Password.args = { ...passwordArgs };
Password.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const toggle = getToggle(canvas);
  const field = getPasswordField(canvasElement);
  await expect(toggle).toHaveAttribute("type", "button");
  await expect(toggle).toHaveAccessibleName("Mostrar palavra-passe");
  await expect(toggle).toHaveAttribute("aria-controls", "password");
  await expect(toggle).not.toHaveAttribute("aria-pressed");
  await expect(toggle.querySelector("i")).toHaveAttribute("aria-hidden", "true");
  await expect(field).toHaveAttribute("type", "password");
};

/** Visible password, after a mouse click: focus and selection stay in the field. */
export const PasswordVisible = PasswordTemplate.bind({});
PasswordVisible.args = { ...passwordArgs, defaultValue: "segredo123" };
PasswordVisible.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const toggle = getToggle(canvas);
  const field = getPasswordField(canvasElement);
  field.focus();
  field.setSelectionRange(2, 5);
  await userEvent.click(toggle);
  await expect(field).toHaveAttribute("type", "text");
  await expect(toggle).toHaveAccessibleName("Esconder palavra-passe");
  await expect(field).toHaveFocus();
  await expect([field.selectionStart, field.selectionEnd]).toEqual([2, 5]);
};

/**
 * Keyboard: Tab, Enter and Space on the button keep focus on it and never submit the form;
 * back in the field the caret is where it was, and Enter in the field submits.
 */
export const PasswordKeyboard = PasswordTemplate.bind({});
PasswordKeyboard.args = { ...passwordArgs, onSubmit: fn() };
PasswordKeyboard.play = async ({ args, canvasElement }) => {
  const canvas = within(canvasElement);
  const toggle = getToggle(canvas);
  const field = getPasswordField(canvasElement);

  await userEvent.click(field);
  await userEvent.keyboard("segredo123");
  field.setSelectionRange(3, 3);

  await userEvent.tab({ shift: true });
  await expect(toggle).toHaveFocus();

  await userEvent.keyboard("{Enter}");
  await expect(field).toHaveAttribute("type", "text");
  await expect(toggle).toHaveAccessibleName("Esconder palavra-passe");
  await expect(toggle).toHaveFocus();

  await userEvent.keyboard(" ");
  await expect(field).toHaveAttribute("type", "password");
  await expect(toggle).toHaveAccessibleName("Mostrar palavra-passe");
  await expect(toggle).toHaveFocus();
  await expect(args.onSubmit).not.toHaveBeenCalled();

  await userEvent.tab();
  await expect(field).toHaveFocus();
  await waitFor(() => expect([field.selectionStart, field.selectionEnd]).toEqual([3, 3]));

  await userEvent.keyboard("{Enter}");
  await expect(args.onSubmit).toHaveBeenCalledTimes(1);
};

/** Focus on the button: outline ring that does not change its size. */
export const PasswordFocus = PasswordTemplate.bind({});
PasswordFocus.args = { ...passwordArgs };
PasswordFocus.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const toggle = getToggle(canvas);
  const { width, height } = toggle.getBoundingClientRect();
  await userEvent.tab();
  await expect(toggle).toHaveFocus();
  const focused = toggle.getBoundingClientRect();
  await expect([focused.width, focused.height]).toEqual([width, height]);
  await expect(width).toBeGreaterThanOrEqual(24);
  await expect(height).toBeGreaterThanOrEqual(24);
};

/** Password with an error message. */
export const PasswordWithError = PasswordTemplate.bind({});
PasswordWithError.args = { ...passwordArgs, error: "A palavra-passe tem de ter pelo menos 8 caracteres." };
PasswordWithError.play = async ({ canvasElement }) => {
  const field = getPasswordField(canvasElement);
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(field).toHaveAccessibleDescription("A palavra-passe tem de ter pelo menos 8 caracteres.");
  await expect(getToggle(within(canvasElement))).toHaveAttribute("aria-controls", "password");
};

/** Dark theme, with the focus on the button. */
export const PasswordDark = PasswordTemplate.bind({});
PasswordDark.args = { ...passwordArgs, darkTheme: "dark" };
PasswordDark.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const toggle = getToggle(canvas);
  await userEvent.tab();
  await expect(toggle).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect(toggle).toHaveAccessibleName("Esconder palavra-passe");
  await expect(getPasswordField(canvasElement)).toHaveAttribute("type", "text");
};
