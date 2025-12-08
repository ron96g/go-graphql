import { useState } from "react";
import type { Application } from "../graphql/types";

interface ApplicationDetailModalProps {
  application: Application;
  onClose: () => void;
}

function SecretField({ label, value }: { label: string; value: string }) {
  const [isVisible, setIsVisible] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mb-4">
      <span className="text-xs text-gray-500">{label}</span>
      <div className="flex items-center gap-2 mt-1">
        <div className="flex-1 font-mono text-sm bg-gray-50 px-3 py-2 rounded border border-gray-200">
          {isVisible ? value : "••••••••••••••••••••••••"}
        </div>
        <button
          onClick={() => setIsVisible(!isVisible)}
          className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded transition-colors"
          title={isVisible ? "Hide" : "Show"}
        >
          {isVisible ? (
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
              />
            </svg>
          ) : (
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
              />
            </svg>
          )}
        </button>
        <button
          onClick={handleCopy}
          className={`p-2 rounded transition-colors ${
            copied
              ? "text-green-600 bg-green-50"
              : "text-gray-500 hover:text-gray-700 hover:bg-gray-100"
          }`}
          title={copied ? "Copied!" : "Copy to clipboard"}
        >
          {copied ? (
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          ) : (
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
              />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}

function CopyableField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mb-4">
      <span className="text-xs text-gray-500">{label}</span>
      <div className="flex items-center gap-2 mt-1">
        <p className="flex-1 font-mono text-sm bg-gray-50 px-3 py-2 rounded border border-gray-200">
          {value}
        </p>
        <button
          onClick={handleCopy}
          className={`p-2 rounded transition-colors ${
            copied
              ? "text-green-600 bg-green-50"
              : "text-gray-500 hover:text-gray-700 hover:bg-gray-100"
          }`}
          title={copied ? "Copied!" : "Copy to clipboard"}
        >
          {copied ? (
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          ) : (
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
              />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}

export function ApplicationDetailModal({
  application,
  onClose,
}: ApplicationDetailModalProps) {
  const apiSubs = application.subscribedApis.edges.map((e) => e.node);
  const eventSubs = application.subscribedEvents.edges.map((e) => e.node);

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {application.name}
            </h2>
            <p className="text-sm text-gray-500">{application.zone}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <div className="px-6 py-4 overflow-y-auto max-h-[calc(90vh-80px)]">
          <CopyableField label="Client ID" value={application.clientid} />
          <SecretField label="Client Secret" value={application.clientsecret} />

          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="bg-blue-50 rounded-lg p-3 text-center">
              <span className="text-2xl font-bold text-blue-600">
                {application.subscribedApis.totalCount}
              </span>
              <p className="text-xs text-blue-600 mt-1">API Subscriptions</p>
            </div>
            <div className="bg-green-50 rounded-lg p-3 text-center">
              <span className="text-2xl font-bold text-green-600">
                {application.subscribedEvents.totalCount}
              </span>
              <p className="text-xs text-green-600 mt-1">Event Subscriptions</p>
            </div>
          </div>

          {apiSubs.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
                API Subscriptions
              </h3>
              <div className="space-y-2">
                {apiSubs.map((sub) => (
                  <div
                    key={sub.id}
                    className="bg-blue-50 border border-blue-100 rounded-lg p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-gray-900">
                        {sub.type}
                      </span>
                      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                        API
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 mt-1 font-mono">
                      {sub.basepath}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {eventSubs.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                Event Subscriptions
              </h3>
              <div className="space-y-2">
                {eventSubs.map((sub) => (
                  <div
                    key={sub.id}
                    className="bg-green-50 border border-green-100 rounded-lg p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-gray-900">
                        {sub.type}
                      </span>
                      <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded">
                        Event
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 mt-1 font-mono">
                      {sub.eventtype}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {apiSubs.length === 0 && eventSubs.length === 0 && (
            <p className="text-gray-500 text-center py-8">No subscriptions</p>
          )}
        </div>
      </div>
    </div>
  );
}
