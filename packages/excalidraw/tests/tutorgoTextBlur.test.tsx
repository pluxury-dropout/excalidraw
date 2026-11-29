// tutorgo: alt-tab во время ввода текста не закрывает редактор.
import React from "react";

import { Excalidraw } from "../index";

import { API } from "./helpers/api";
import { Pointer, UI } from "./helpers/ui";
import { getTextEditor } from "./queries/dom";
import { render } from "./test-utils";

const { h } = window;
const mouse = new Pointer("mouse");
const selector = ".excalidraw-textEditorContainer > textarea";

const openEditor = async () => {
  await render(<Excalidraw handleKeyboardGlobally={true} />);
  const text = API.createElement({ type: "text", text: "ola", x: 60, y: 0 });
  API.setElements([text]);
  UI.clickTool("text");
  mouse.clickAt(text.x + 10, text.y + 10);
  const editor = await getTextEditor(selector);
  // onblur вешается в setTimeout после открытия
  await new Promise((r) => setTimeout(r, 0));
  return editor;
};

describe("tutorgo: blur текстового поля", () => {
  afterEach(() => vi.restoreAllMocks());

  it("окно потеряло фокус (alt-tab) — редактор остаётся открытым", async () => {
    const editor = await openEditor();
    vi.spyOn(document, "hasFocus").mockReturnValue(false);
    editor.dispatchEvent(new FocusEvent("blur"));
    await new Promise((r) => setTimeout(r, 0));
    expect(h.state.editingTextElement).not.toBe(null);
  });

  it("обычный blur внутри страницы — ввод завершается", async () => {
    const editor = await openEditor();
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    editor.dispatchEvent(new FocusEvent("blur"));
    expect(h.state.editingTextElement).toBe(null);
  });
});
