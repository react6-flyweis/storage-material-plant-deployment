import React, { useState } from "react";
import Modal from "../Modal";
import Button from "../common_component/Button";
import {
  Bell,
  Mail,
  MessageSquare,
  Smartphone,
  AlertCircle,
  Loader2,
  Send,
  Users,
  CheckCircle2,
  MinusCircle,
} from "lucide-react";
import { useSendDeliveryReminderMutation, type SendReminderChannels } from "@/redux/api/deliveriesApi";

/** Who was reached on which channel, from the send-reminder response. */
const getRecipientResults = (channels: SendReminderChannels) => [
  {
    label: "Customer",
    sends: [
      { label: "Email", ok: !!channels.email },
      { label: "SMS", ok: !!channels.sms },
      { label: "In-app", ok: !!channels.inApp },
    ],
  },
  {
    label: "Project manager",
    sends: [
      { label: "Email", ok: !!channels.staff?.projectManager?.email },
      { label: "SMS", ok: !!channels.staff?.projectManager?.sms },
    ],
  },
  {
    label: "Installer",
    sends: [
      { label: "Email", ok: !!channels.staff?.installer?.email },
      { label: "SMS", ok: !!channels.staff?.installer?.sms },
    ],
  },
];

interface SendReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  deliveryId: string;
  deliveryNumber?: string;
  projectName?: string;
  recipientName?: string;
  /** Called once the reminder is sent; the results stay open in this modal. */
  onSuccess?: () => void;
}

const SendReminderModal: React.FC<SendReminderModalProps> = ({
  isOpen,
  onClose,
  deliveryId,
  deliveryNumber,
  projectName,
  recipientName,
  onSuccess,
}) => {
  const [customMessage, setCustomMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [sentChannels, setSentChannels] = useState<SendReminderChannels | null>(null);
  const [sendReminder, { isLoading }] = useSendDeliveryReminderMutation();

  if (!isOpen) return null;

  const handleClose = () => {
    setCustomMessage("");
    setErrorMessage("");
    setSentChannels(null);
    onClose();
  };

  const handleSend = async () => {
    if (!deliveryId) {
      setErrorMessage("Missing delivery ID.");
      return;
    }

    setErrorMessage("");

    try {
      const response = await sendReminder({
        deliveryId,
        message: customMessage.trim() || undefined,
      }).unwrap();

      setSentChannels(response?.data?.channels ?? { email: false, sms: false, inApp: false });
      setCustomMessage("");
      onSuccess?.();
    } catch (err: unknown) {
      const errorObj = err as { status?: number; data?: { message?: string }; message?: string };
      const status = errorObj?.status;
      const apiMessage = errorObj?.data?.message || errorObj?.message;

      if (status === 400) {
        setErrorMessage(apiMessage || "Cannot send reminder: delivery is already completed, cancelled, or has no valid contact channel.");
      } else if (status === 403) {
        setErrorMessage(apiMessage || "Access denied: you do not have permission to send reminders for this project.");
      } else if (status === 404) {
        setErrorMessage(apiMessage || "Delivery not found.");
      } else {
        setErrorMessage(apiMessage || "Failed to send delivery reminder. Please try again.");
      }
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={sentChannels ? "Reminder Sent" : "Send Delivery Reminder"}
      width="max-w-lg"
    >
      {sentChannels ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm text-[#101828]">
            <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
            Reminder sent for delivery <span className="font-semibold">{deliveryNumber || deliveryId}</span>
          </div>

          <ul className="divide-y divide-gray-100 border border-gray-100 rounded-xl">
            {getRecipientResults(sentChannels).map((recipient) => (
              <li key={recipient.label} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="text-sm font-semibold text-[#101828]">{recipient.label}</span>
                <span className="flex flex-wrap justify-end gap-1.5">
                  {recipient.sends.map((send) => (
                    <span
                      key={send.label}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium ${
                        send.ok ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {send.ok ? <CheckCircle2 size={12} /> : <MinusCircle size={12} />}
                      {send.label}
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>

          <p className="text-[11px] text-[#6A7282]">
            Grey means not sent: no phone or email on file, the channel is off, or the send failed.
          </p>

          <div className="flex justify-end pt-2">
            <Button variant="primary" size="md" onClick={handleClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
      <div className="space-y-4">
        {/* Context card */}
        <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#6A7282]">
            <span>Target Delivery</span>
            <span className="font-semibold text-[#101828]">{deliveryNumber || deliveryId}</span>
          </div>
          {projectName && (
            <div className="flex items-center justify-between text-xs text-[#6A7282]">
              <span>Project</span>
              <span className="font-medium text-[#101828] truncate max-w-60">{projectName}</span>
            </div>
          )}
          {recipientName && (
            <div className="flex items-center justify-between text-xs text-[#6A7282]">
              <span>Receiving POC</span>
              <span className="font-medium text-[#101828]">{recipientName}</span>
            </div>
          )}
        </div>

        {/* Channels Information */}
        <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-100 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1E51A4] flex items-center gap-1.5">
            <Bell size={13} /> Notification Channels
          </p>
          <p className="text-xs text-[#4A5565] leading-relaxed">
            The customer gets email, SMS and an in-app alert. The project manager and installer get email and SMS. Anyone without a phone or email on file is skipped.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-white text-gray-700 border border-blue-200">
              <Mail size={12} className="text-blue-500" /> Customer Email
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-white text-gray-700 border border-blue-200">
              <Smartphone size={12} className="text-emerald-500" /> Site SMS
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-white text-gray-700 border border-blue-200">
              <MessageSquare size={12} className="text-purple-500" /> In-App Alert
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-white text-gray-700 border border-blue-200">
              <Users size={12} className="text-amber-500" /> PM &amp; Installer Email + SMS
            </span>
          </div>
        </div>

        {/* Custom Message Field */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#4A5565]">
            Custom Note (Optional)
          </label>
          <textarea
            value={customMessage}
            onChange={(e) => setCustomMessage(e.target.value)}
            placeholder="Add an optional custom note (e.g., Driver is on schedule, please have unloading equipment ready)..."
            rows={3}
            className="w-full text-sm rounded-xl border border-gray-200 p-3 text-[#101828] placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1E51A4] focus:border-transparent transition-all resize-none"
            maxLength={500}
          />
          <div className="flex justify-between text-[11px] text-[#6A7282]">
            <span>Leave empty to send standard automated reminder.</span>
            <span>{customMessage.length}/500</span>
          </div>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2 animate-in fade-in">
            <AlertCircle size={16} className="shrink-0 mt-0.5 text-red-500" />
            <span className="leading-snug">{errorMessage}</span>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="white" onClick={handleClose} size="md" disabled={isLoading}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSend}
            size="md"
            disabled={isLoading}
            className="flex items-center gap-2"
          >
            {isLoading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <Send size={15} />
                Send Reminder Now
              </>
            )}
          </Button>
        </div>
      </div>
      )}
    </Modal>
  );
};

export default SendReminderModal;
