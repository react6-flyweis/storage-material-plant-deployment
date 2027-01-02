import React from "react";
import {
  MessageCircle,
  Loader2,
  Check,
  CheckCheck,
  FileText,
  Download,
} from "lucide-react";
import type { TeamMessage } from "@/types/communication";
import { formatMessageTime, formatMessageDateHeader } from "./types";

interface ChatMessageListProps {
  messages: TeamMessage[];
  isLoadingHistory: boolean;
  isFetchingOlder?: boolean;
  currentUserId?: string;
  currentUserName?: string;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;
  onScroll?: React.UIEventHandler<HTMLDivElement>;
}

export const ChatMessageList: React.FC<ChatMessageListProps> = ({
  messages,
  isLoadingHistory,
  isFetchingOlder = false,
  currentUserId,
  currentUserName,
  messagesEndRef,
  scrollContainerRef,
  onScroll,
}) => {
  return (
    <div
      ref={scrollContainerRef}
      onScroll={onScroll}
      className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-4"
    >
      {isFetchingOlder && (
        <div className="flex items-center justify-center gap-2 py-2 text-xs text-gray-400">
          <Loader2 className="animate-spin h-4 w-4 text-blue-500" />
          Loading older messages...
        </div>
      )}
      {isLoadingHistory ? (
        <div className="flex flex-col items-center justify-center h-full text-xs text-gray-400">
          <Loader2 className="animate-spin h-6 w-6 text-blue-500 mb-2" />
          Loading message history...
        </div>
      ) : messages.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-full text-center p-6 text-gray-400">
          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-3">
            <MessageCircle className="h-6 w-6 text-slate-400" />
          </div>
          <p className="text-sm font-semibold text-slate-700">No messages yet</p>
          <p className="text-xs text-slate-400 mt-1 max-w-xs">
            Start the conversation by sending a message below.
          </p>
        </div>
      ) : (
        messages.map((msg, index) => {
          const isMe =
            msg.senderId === currentUserId ||
            msg.isOptimistic ||
            msg.senderName === currentUserName;

          const prevMsg = messages[index - 1];
          const showDateHeader =
            !prevMsg ||
            formatMessageDateHeader(prevMsg.createdAt) !==
            formatMessageDateHeader(msg.createdAt);

          const isRead = (msg.readBy && msg.readBy.length > 0) || false;

          return (
            <React.Fragment key={msg._id || index}>
              {showDateHeader && (
                <div className="flex justify-center my-3">
                  <span className="bg-slate-200/80 text-slate-600 text-[10px] font-semibold px-3 py-0.5 rounded-full shadow-2xs">
                    {formatMessageDateHeader(msg.createdAt)}
                  </span>
                </div>
              )}

              <div
                className={`flex flex-col ${isMe ? "items-end" : "items-start"
                  }`}
              >
                {!isMe && (
                  <div className="flex items-center gap-2 mb-1 pl-1">
                    <span className="text-xs font-semibold text-slate-700">
                      {msg.senderName}
                    </span>
                    {msg.senderRole && (
                      <span className="text-[10px] text-slate-400">
                        • {msg.senderRole}
                      </span>
                    )}
                  </div>
                )}

                <div
                  className={`max-w-[75%] rounded-2xl p-3 text-sm shadow-xs ${isMe
                      ? "bg-[#4285F4] text-white rounded-tr-none"
                      : "bg-white text-[#051321] rounded-tl-none border border-slate-100"
                    }`}
                >
                  {/* Text content */}
                  {msg.content && (
                    <p className="whitespace-pre-wrap leading-relaxed break-words">
                      {msg.content}
                    </p>
                  )}

                  {/* Attachments */}
                  {msg.attachments && msg.attachments.length > 0 && (
                    <div
                      className={`space-y-2 ${msg.content ? "mt-2 pt-2 border-t border-white/20" : ""
                        }`}
                    >
                      {msg.attachments.map((att, attIdx) => {
                        const isImage =
                          att.type?.startsWith("image/") ||
                          /\.(jpg|jpeg|png|webp|gif)$/i.test(att.url);

                        if (isImage) {
                          return (
                            <div
                              key={attIdx}
                              className="rounded-lg overflow-hidden border border-black/10 max-h-60"
                            >
                              <a
                                href={att.url}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <img
                                  src={att.url}
                                  alt={att.name}
                                  className="w-full h-auto object-cover hover:opacity-90 transition-opacity"
                                />
                              </a>
                            </div>
                          );
                        }

                        return (
                          <a
                            key={attIdx}
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            download={att.name}
                            className={`flex items-center gap-2 p-2 rounded-lg text-xs transition-colors ${isMe
                                ? "bg-blue-600/50 hover:bg-blue-600/70 text-white"
                                : "bg-slate-100 hover:bg-slate-200 text-slate-800"
                              }`}
                          >
                            <FileText size={16} className="shrink-0" />
                            <span className="truncate flex-1 font-medium">
                              {att.name}
                            </span>
                            <Download size={14} className="shrink-0 opacity-70" />
                          </a>
                        );
                      })}
                    </div>
                  )}

                  {/* Message Footer: Timestamp & Read receipts */}
                  <div
                    className={`flex items-center justify-end gap-1 mt-1 text-[10px] ${isMe ? "text-blue-100" : "text-slate-400"
                      }`}
                  >
                    <span>{formatMessageTime(msg.createdAt)}</span>
                    {isMe && (
                      <span>
                        {msg.status === "pending" ? (
                          <Loader2 size={11} className="animate-spin" />
                        ) : isRead ? (
                          <CheckCheck
                            size={13}
                            className="text-white"
                          // title="Read"
                          />
                        ) : (
                          <Check
                            size={13}
                            className="text-blue-200"
                          // title="Delivered"
                          />
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </React.Fragment>
          );
        })
      )}
      <div ref={messagesEndRef} />
    </div>
  );
};
