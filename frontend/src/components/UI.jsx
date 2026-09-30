import React from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

export const Badge = ({
                        children,
                        tone = "gray",
                      }) => {
  return (
      <span
          className={`badge ${tone}`}
          style={{
            borderRadius: 4,
          }}
      >
      {children}
    </span>
  );
};

export const PageHead = ({
                           title,
                           description,
                           actions,
                         }) => {
  return (
      <div className="page-head">
        <div>
          <h2>{title}</h2>

          {description && (
              <p>{description}</p>
          )}
        </div>

        {actions && (
            <div className="page-actions">
              {actions}
            </div>
        )}
      </div>
  );
};

export const Card = ({
                       title,
                       children,
                       action,
                       className = "",
                     }) => {
  return (
      <section
          className={`card ${className}`.trim()}
      >
        {(title || action) && (
            <div className="card-title">
              {title ? (
                  <h3>{title}</h3>
              ) : (
                  <span />
              )}

              {action && (
                  <div className="card-action">
                    {action}
                  </div>
              )}
            </div>
        )}

        {children}
      </section>
  );
};

export const Empty = ({
                        text = "No records available.",
                      }) => {
  return (
      <div
          className="empty"
          role="status"
      >
        {text}
      </div>
  );
};

export const MetricCard = ({
                             label,
                             value,
                             detail,
                             tone = "good",
                             icon,
                           }) => {
  return (
      <div className="card tight">
        <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 14,
              minWidth: 0,
            }}
        >
          <div
              style={{
                minWidth: 0,
              }}
          >
            <div
                className="metric"
                style={{
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
            >
              {value}
            </div>

            <div className="metric-label">
              {label}
            </div>
          </div>

          {icon && (
              <div
                  className="metric-icon"
                  aria-hidden="true"
                  style={{
                    flexShrink: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#526276",
                  }}
              >
                {React.isValidElement(icon)
                    ? React.cloneElement(icon, {
                      color: "#526276",
                      strokeWidth: 1.8,
                    })
                    : icon}
              </div>
          )}
        </div>

        {detail && (
            <div
                className={`trend ${tone}`}
                style={{
                  marginTop: 8,
                }}
            >
              {detail}
            </div>
        )}
      </div>
  );
};

export const SeverityBadge = ({
                                severity,
                              }) => {
  const normalized = String(
      severity || "Healthy"
  )
      .trim()
      .toLowerCase();

  let tone = "green";
  let label = "Healthy";

  if (normalized === "critical") {
    tone = "red";
    label = "Critical";
  } else if (
      normalized === "medium" ||
      normalized === "at risk"
  ) {
    tone = "orange";
    label = "Medium";
  } else if (normalized === "failed") {
    tone = "red";
    label = "Failed";
  } else if (normalized === "recovered") {
    tone = "green";
    label = "Recovered";
  } else if (normalized === "active") {
    tone = "green";
    label = "Active";
  }

  return (
      <span
          className={`badge ${tone}`}
          style={{
            display: "inline-flex",
            alignItems: "center",
            width: "fit-content",
            borderRadius: 4,
          }}
      >
      {label}
    </span>
  );
};

export const StatusIcon = ({
                             type = "info",
                           }) => {
  const iconProps = {
    size: 15,
    strokeWidth: 1.8,
    color: "#526276",
    "aria-hidden": true,
  };

  if (type === "success") {
    return <CheckCircle2 {...iconProps} />;
  }

  if (
      type === "warning" ||
      type === "danger"
  ) {
    return <AlertTriangle {...iconProps} />;
  }

  return <Activity {...iconProps} />;
};

export const Progress = ({
                           value = 0,
                         }) => {
  const numericValue = Number(value);

  const safeValue = Number.isFinite(
      numericValue
  )
      ? Math.max(
          0,
          Math.min(100, numericValue)
      )
      : 0;

  return (
      <div
          className="progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(
              safeValue
          )}
      >
      <span
          style={{
            width: `${safeValue}%`,
          }}
      />
      </div>
  );
};

export const fmt = (number) => {
  const value = Number(number);

  if (!Number.isFinite(value)) {
    return "0";
  }

  return new Intl.NumberFormat(
      "en-US"
  ).format(value);
};