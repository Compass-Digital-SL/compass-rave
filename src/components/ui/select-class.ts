/** Native <select>/<textarea> styled like <Input>. */
export const selectClass =
  "h-9 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30";
export const textareaClass = selectClass.replace("h-9 ", "min-h-20 py-2 ");
