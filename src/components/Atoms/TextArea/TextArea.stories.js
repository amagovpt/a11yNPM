import React from "react";
import { expect, userEvent, within } from "@storybook/test";
import { TextArea } from "./index";
import Documentation from './Documentation.md'
import { useDarkMode } from 'storybook-dark-mode';

export default {
  title: "components/Atoms/TextArea",
  component: TextArea,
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
  return <TextArea {...args} darkTheme={useDarkMode() ? "dark" : "light"} />;
};

export const Default = Template.bind({});
Default.args = {
  label: "Custom TextArea",
  type: "text",
  placeholder: "Enter value",
  error: "",
};

/** ARTE-71: error linked to the field (aria-invalid, aria-describedby) and announced. */
export const WithError = Template.bind({});
WithError.args = {
  id: "textarea-with-error",
  label: "Nome da equipa",
  type: "text",
  error: "Indique o nome da equipa.",
};
WithError.play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const field = canvasElement.querySelector("textarea");
  await expect(field).toHaveAccessibleName("Nome da equipa");
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(field).toHaveAttribute("aria-describedby", "textarea-with-error-error");
  await expect(field).toHaveAccessibleDescription("Indique o nome da equipa.");
  await expect(canvasElement.querySelector("#textarea-with-error-error")).toHaveAttribute("aria-live", "polite");
  await userEvent.tab();
  await expect(field).toHaveFocus();
  await expect(canvas.getByText("Indique o nome da equipa.")).toBeVisible();
};
