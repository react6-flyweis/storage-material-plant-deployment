import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from "react";
import { useAppSelector } from "@/redux/hooks";
import type { RootState } from "@/redux/store";
import { useSocket } from "@/context/useSocket";
import {
  useGetUsersQuery,
  useGetConversationsQuery,
  useGetDirectMessagesQuery,
  useLazyGetDirectMessagesQuery,
  useGetGroupMessagesQuery,
  useLazyGetGroupMessagesQuery,
  useGetGroupDetailsQuery,
} from "@/redux/api/teamChatApi";
import { useGetPresignedUrlMutation } from "@/redux/api/uploadApi";
import type {
  TeamMessage,
  TeamAttachment,
  TeamTypingEvent,
  TeamMessagesReadEvent,
} from "@/types/communication";

import { type ActiveChatState } from "./types";
import { ChatSidebar } from "./ChatSidebar";
import { ChatHeader } from "./ChatHeader";
import { ChatMessageList } from "./ChatMessageList";
import { ChatInputBar } from "./ChatInputBar";
import { ChatDrawer } from "./ChatDrawer";
import { ChatEmptyState } from "./ChatEmptyState";
import { NewChatModal } from "./NewChatModal";

const CommunicationView: React.FC = () => {
  const currentUser = useAppSelector((state: RootState) => state.auth.user);
  const {
    socket,
    isConnected,
    joinChannel,
    leaveChannel,
    sendTypingStart,
    sendTypingStop,
    sendMessage,
  } = useSocket();

  const [activeTab, setActiveTab] = useState<"Departments" | "Direct">("Departments");
  const [activeChat, setActiveChat] = useState<ActiveChatState | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [messageInput, setMessageInput] = useState("");
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<"Members" | "Files">("Members");
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [isNewChatModalOpen, setIsNewChatModalOpen] = useState(false);

  // File upload state
  const [pendingAttachments, setPendingAttachments] = useState<TeamAttachment[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  // Real-time local message list & typing users map
  const [liveMessages, setLiveMessages] = useState<TeamMessage[]>([]);
  const [typingUsers, setTypingUsers] = useState<Record<string, { isTyping: boolean; name: string }>>({});

  // Infinite loading pagination state for message history
  const [messagePage, setMessagePage] = useState(1);
  const [olderMessagesState, setOlderMessagesState] = useState<{
    chatKey: string;
    messages: TeamMessage[];
    hasMore: boolean | null;
  }>({ chatKey: "", messages: [], hasMore: null });
  const [isFetchingOlder, setIsFetchingOlder] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isPrependingRef = useRef(false);
  const prevScrollHeightRef = useRef(0);
  const prevScrollTopRef = useRef(0);
  const shouldScrollAutoRef = useRef(true);
  const activeChatKeyRef = useRef("");
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [getPresignedUrl] = useGetPresignedUrlMutation();

  // Queries
  const { data: usersData, isLoading: isLoadingUsers } = useGetUsersQuery();
  const { data: conversationsData, isLoading: isLoadingConversations } = useGetConversationsQuery();

  // Active chat message history queries (page 1 via subscription, older pages via lazy query)
  const isDirectActive = activeChat?.type === "direct" && Boolean(activeChat.id);
  const isGroupActive = activeChat?.type === "group" && Boolean(activeChat.id);
  const currentChatKey = activeChat ? `${activeChat.type}:${activeChat.id}:${activeTab}` : "";

  useEffect(() => {
    activeChatKeyRef.current = currentChatKey;
  }, [currentChatKey]);

  const {
    currentData: directHistoryData,
    isLoading: isLoadingDirectHistory,
  } = useGetDirectMessagesQuery(
    { userId: activeChat?.id || "", page: 1, limit: 50 },
    { skip: !isDirectActive }
  );

  const {
    currentData: groupHistoryData,
    isLoading: isLoadingGroupHistory,
  } = useGetGroupMessagesQuery(
    { groupId: activeChat?.id || "", page: 1, limit: 50 },
    { skip: !isGroupActive }
  );

  const [fetchOlderDirectMessages] = useLazyGetDirectMessagesQuery();
  const [fetchOlderGroupMessages] = useLazyGetGroupMessagesQuery();

  const {
    data: groupDetails,
    isLoading: isLoadingGroupDetails,
  } = useGetGroupDetailsQuery(activeChat?.id || "", {
    skip: !isGroupActive,
  });

  const activeHistoryData = isDirectActive
    ? directHistoryData
    : isGroupActive
    ? groupHistoryData
    : undefined;
  const isLoadingHistory = isLoadingDirectHistory || isLoadingGroupHistory;

  const hasMoreMessages = useMemo(() => {
    if (olderMessagesState.chatKey === currentChatKey && olderMessagesState.hasMore !== null) {
      return olderMessagesState.hasMore;
    }
    if (!activeHistoryData) return false;
    if (typeof activeHistoryData.hasMore === "boolean") {
      return activeHistoryData.hasMore;
    }
    const incoming = activeHistoryData.messages || [];
    const total = activeHistoryData.total ?? 0;
    const page = activeHistoryData.page ?? 1;
    const limit = activeHistoryData.limit ?? 50;
    return total > 0 ? page * limit < total : incoming.length >= limit;
  }, [activeHistoryData, currentChatKey, olderMessagesState]);

  const resetPaginationState = useCallback(() => {
    setMessagePage(1);
    setOlderMessagesState({ chatKey: "", messages: [], hasMore: null });
    setIsFetchingOlder(false);
    isPrependingRef.current = false;
    shouldScrollAutoRef.current = true;
  }, []);

  // Merge historical messages (page 1 + accumulated older pages) with live socket messages
  const displayedMessages = useMemo(() => {
    const pageOneMessages = activeHistoryData?.messages || [];
    const olderMessages =
      olderMessagesState.chatKey === currentChatKey ? olderMessagesState.messages : [];

    const map = new Map<string, TeamMessage>();
    olderMessages.forEach((m) => map.set(m._id, m));
    pageOneMessages.forEach((m) => map.set(m._id, m));
    liveMessages.forEach((m) => {
      // replace optimistic or append
      const existingTempKey = Array.from(map.keys()).find(
        (k) =>
          k.startsWith("temp-") &&
          map.get(k)?.content === m.content &&
          map.get(k)?.senderId === m.senderId
      );
      if (existingTempKey) {
        map.delete(existingTempKey);
      }
      map.set(m._id, m);
    });

    return Array.from(map.values()).sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  }, [activeHistoryData, olderMessagesState, currentChatKey, liveMessages]);

  // Scroll handling: preserve position when prepending older messages, otherwise scroll to bottom
  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  };

  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (isPrependingRef.current && container) {
      const heightDiff = container.scrollHeight - prevScrollHeightRef.current;
      if (heightDiff > 0) {
        container.scrollTop = prevScrollTopRef.current + heightDiff;
        isPrependingRef.current = false;
      }
      return;
    }

    if (displayedMessages.length === 0) return;

    if (shouldScrollAutoRef.current) {
      scrollToBottom("auto");
      shouldScrollAutoRef.current = false;
    } else {
      scrollToBottom("smooth");
    }
  }, [displayedMessages]);

  const handleMessagesScroll = useCallback(async () => {
    const container = scrollContainerRef.current;
    if (!container || !activeChat) return;

    if (
      container.scrollTop <= 80 &&
      hasMoreMessages &&
      !isFetchingOlder &&
      !isLoadingHistory
    ) {
      const nextPage = messagePage + 1;
      const requestChatKey = currentChatKey;
      prevScrollHeightRef.current = container.scrollHeight;
      prevScrollTopRef.current = container.scrollTop;
      isPrependingRef.current = true;
      setIsFetchingOlder(true);

      try {
        const res =
          activeChat.type === "direct"
            ? await fetchOlderDirectMessages({
                userId: activeChat.id,
                page: nextPage,
                limit: 50,
              }).unwrap()
            : await fetchOlderGroupMessages({
                groupId: activeChat.id,
                page: nextPage,
                limit: 50,
              }).unwrap();

        if (activeChatKeyRef.current !== requestChatKey) {
          isPrependingRef.current = false;
          return;
        }

        const incoming = res.messages || [];
        const total = res.total ?? 0;
        const page = res.page ?? nextPage;
        const limit = res.limit ?? 50;
        const nextHasMore =
          typeof res.hasMore === "boolean"
            ? res.hasMore
            : total > 0
            ? page * limit < total
            : incoming.length >= limit;

        setMessagePage(nextPage);
        setOlderMessagesState((prev) => {
          const existing = prev.chatKey === requestChatKey ? prev.messages : [];
          const map = new Map<string, TeamMessage>();
          incoming.forEach((m) => map.set(m._id, m));
          existing.forEach((m) => map.set(m._id, m));
          return {
            chatKey: requestChatKey,
            messages: Array.from(map.values()),
            hasMore: nextHasMore,
          };
        });
      } catch {
        isPrependingRef.current = false;
      } finally {
        if (activeChatKeyRef.current === requestChatKey) {
          setIsFetchingOlder(false);
        }
      }
    }
  }, [
    activeChat,
    currentChatKey,
    fetchOlderDirectMessages,
    fetchOlderGroupMessages,
    hasMoreMessages,
    isFetchingOlder,
    isLoadingHistory,
    messagePage,
  ]);

  // Join / Leave channel lifecycle
  useEffect(() => {
    if (!activeChat) return;

    joinChannel(activeChat.type, activeChat.id);

    return () => {
      leaveChannel(activeChat.type, activeChat.id);
    };
  }, [activeChat, joinChannel, leaveChannel]);

  // Listen to live socket events for current chat
  useEffect(() => {
    if (!socket || !activeChat) return;

    // 1. new_team_message
    const handleNewMessage = (msg: TeamMessage) => {
      const isForCurrentChannel =
        (activeChat.type === "direct" &&
          msg.channelType === "direct" &&
          (msg.senderId === activeChat.id ||
            msg.participants?.includes(activeChat.id) ||
            msg.senderId === currentUser?._id)) ||
        (activeChat.type === "group" &&
          msg.channelType === "group" &&
          msg.groupId === activeChat.id);

      if (isForCurrentChannel) {
        setLiveMessages((prev) => {
          const existingIdx = prev.findIndex(
            (m) =>
              m._id === msg._id ||
              (m.isOptimistic &&
                m.content === msg.content &&
                m.senderId === msg.senderId)
          );
          if (existingIdx !== -1) {
            const next = [...prev];
            next[existingIdx] = msg;
            return next;
          }
          return [...prev, msg];
        });
      }
    };

    // 2. team_typing
    const handleTyping = (data: TeamTypingEvent) => {
      if (
        data.channelId &&
        data.channelId !== activeChat.id &&
        data.userId !== activeChat.id
      ) {
        return;
      }
      setTypingUsers((prev) => {
        if (data.isTyping) {
          return { ...prev, [data.name]: { isTyping: true, name: data.name } };
        }
        const next = { ...prev };
        delete next[data.name];
        return next;
      });
    };

    // 3. team_messages_read
    const handleMessagesRead = (data: TeamMessagesReadEvent) => {
      if (
        data.channelType === activeChat.type &&
        data.channelId === activeChat.id
      ) {
        setLiveMessages((prev) =>
          prev.map((msg) => {
            if (!msg.readBy?.includes(data.by)) {
              return { ...msg, readBy: [...(msg.readBy || []), data.by] };
            }
            return msg;
          })
        );
      }
    };

    // 4. team_chat_error
    const handleChatError = (data: { message: string }) => {
      console.error("[CommunicationView] team_chat_error:", data);
      setErrorBanner(data.message || "Failed to deliver message");
    };

    socket.on("new_team_message", handleNewMessage);
    socket.on("team_typing", handleTyping);
    socket.on("team_messages_read", handleMessagesRead);
    socket.on("team_chat_error", handleChatError);

    return () => {
      socket.off("new_team_message", handleNewMessage);
      socket.off("team_typing", handleTyping);
      socket.off("team_messages_read", handleMessagesRead);
      socket.off("team_chat_error", handleChatError);
    };
  }, [socket, activeChat, currentUser]);

  // Handle typing debounce
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setMessageInput(val);

    if (!activeChat) return;

    sendTypingStart(activeChat.type, activeChat.id);

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      sendTypingStop(activeChat.type, activeChat.id);
    }, 2500);
  };

  // Handle file uploads to presigned S3
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setErrorBanner(null);

    try {
      const uploaded: TeamAttachment[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        // 1. Get presigned URL
        const presigned = await getPresignedUrl({
          fileName: file.name,
          fileType: file.type || "application/octet-stream",
          folder: "chat-attachments",
        }).unwrap();

        // 2. PUT directly to S3
        const uploadRes = await fetch(presigned.uploadUrl, {
          method: "PUT",
          body: file,
          headers: {
            "Content-Type": file.type || "application/octet-stream",
          },
        });

        if (!uploadRes.ok) {
          throw new Error(`Failed to upload ${file.name}`);
        }

        uploaded.push({
          url: presigned.fileUrl,
          name: file.name,
          type: file.type,
          size: file.size,
        });
      }

      setPendingAttachments((prev) => [...prev, ...uploaded]);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to upload file attachment";
      console.error("[CommunicationView] File upload error:", err);
      setErrorBanner(message);
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const removePendingAttachment = (index: number) => {
    setPendingAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  // Send message
  const handleSendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeChat) return;

    const trimmed = messageInput.trim();
    if (!trimmed && pendingAttachments.length === 0) return;

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    sendTypingStop(activeChat.type, activeChat.id);

    // Optimistic UI message
    const tempId = `temp-${Date.now()}`;
    const optimisticMsg: TeamMessage = {
      _id: tempId,
      channelType: activeChat.type,
      groupId: activeChat.type === "group" ? activeChat.id : undefined,
      senderId: currentUser?._id || "me",
      senderName: currentUser?.name || "You",
      senderRole: currentUser?.role,
      content: trimmed,
      attachments: [...pendingAttachments],
      createdAt: new Date().toISOString(),
      isOptimistic: true,
      status: "pending",
    };

    setLiveMessages((prev) => [...prev, optimisticMsg]);

    // Emit over socket
    sendMessage({
      channelType: activeChat.type,
      channelId: activeChat.id,
      content: trimmed,
      attachments: pendingAttachments.length > 0 ? pendingAttachments : undefined,
    });

    setMessageInput("");
    setPendingAttachments([]);
  };

  // Active typing list string
  const typingText = useMemo(() => {
    const names = Object.keys(typingUsers);
    if (names.length === 0) return null;
    if (names.length === 1) return `${names[0]} is typing...`;
    return `${names.slice(0, 2).join(", ")} and others are typing...`;
  }, [typingUsers]);

  // Extract shared files from messages for the Files drawer
  const sharedFiles = useMemo(() => {
    const files: TeamAttachment[] = [];
    displayedMessages.forEach((msg) => {
      if (msg.attachments && msg.attachments.length > 0) {
        files.push(...msg.attachments);
      }
    });
    return files;
  }, [displayedMessages]);

  return (
    <div
      data-tour="communication-tab"
      className="flex h-[calc(100vh-140px)] bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mt-6"
    >
      {/* 1. Left Contact Sidebar */}
      <ChatSidebar
        currentUser={currentUser}
        isConnected={isConnected}
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setActiveTab(tab);
          resetPaginationState();
        }}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        activeChat={activeChat}
        onSelectChat={(chat) => {
          setActiveChat(chat);
          setLiveMessages([]);
          setTypingUsers({});
          setErrorBanner(null);
          setIsDrawerOpen(false);
          resetPaginationState();
        }}
        conversations={conversationsData || []}
        isLoadingConversations={isLoadingConversations}
        onOpenNewChat={() => setIsNewChatModalOpen(true)}
      />

      {/* 2. Right Chat Main Area */}
      <div className="flex-1 flex flex-col bg-[#F8FAFC] relative min-w-0">
        {activeChat ? (
          <>
            <ChatHeader
              activeChat={activeChat}
              typingText={typingText}
              errorBanner={errorBanner}
              setErrorBanner={setErrorBanner}
              isDrawerOpen={isDrawerOpen}
              setIsDrawerOpen={setIsDrawerOpen}
            />

            <ChatMessageList
              messages={displayedMessages}
              isLoadingHistory={isLoadingHistory && displayedMessages.length === 0}
              isFetchingOlder={isFetchingOlder}
              currentUserId={currentUser?._id}
              currentUserName={currentUser?.name}
              messagesEndRef={messagesEndRef}
              scrollContainerRef={scrollContainerRef}
              onScroll={handleMessagesScroll}
            />

            <ChatInputBar
              chatName={activeChat.name}
              messageInput={messageInput}
              onInputChange={handleInputChange}
              onSendMessage={handleSendMessage}
              pendingAttachments={pendingAttachments}
              onRemoveAttachment={removePendingAttachment}
              onFileSelect={handleFileSelect}
              isUploading={isUploading}
            />
          </>
        ) : (
          <ChatEmptyState />
        )}
      </div>

      {/* 3. Right Sidebar Details Drawer */}
      {activeChat && (
        <ChatDrawer
          isOpen={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
          activeChat={activeChat}
          drawerTab={drawerTab}
          setDrawerTab={setDrawerTab}
          groupDetails={groupDetails}
          isLoadingGroupDetails={isLoadingGroupDetails}
          sharedFiles={sharedFiles}
        />
      )}

      {/* 4. New Direct Chat Modal */}
      <NewChatModal
        isOpen={isNewChatModalOpen}
        onClose={() => setIsNewChatModalOpen(false)}
        users={usersData || []}
        isLoadingUsers={isLoadingUsers}
        onSelectUser={(chat) => {
          setActiveChat(chat);
          setActiveTab("Direct");
          setLiveMessages([]);
          setTypingUsers({});
          setErrorBanner(null);
          setIsDrawerOpen(false);
          resetPaginationState();
        }}
        currentUserId={currentUser?._id}
      />
    </div>
  );
};

export default CommunicationView;
