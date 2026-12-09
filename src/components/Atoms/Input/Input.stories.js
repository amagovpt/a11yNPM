import React from "react";
import { expect, userEvent, within } from "@storybook/test";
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
