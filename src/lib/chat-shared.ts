export type ChatMessage = {
  id: string;
  text: string;
  fromSanta: boolean;
  createdAt: string;
};

export const MAX_MESSAGE_LENGTH = 2000;
