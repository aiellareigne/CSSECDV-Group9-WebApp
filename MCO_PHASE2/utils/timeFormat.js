const timeFormat = (timestamp) => {
    const now = new Date();

    const diffMs = now - new Date(timestamp);
    const diffSec = Math.floor(diffMs / 1000);

    if (diffSec < 60) {
        return `${diffSec} second${diffSec !== 1 ? "s" : ""} ago`;
    }

    const diffMin = Math.floor(diffSec / 60);

    if (diffMin < 60) {
        return `${diffMin} minute${diffMin !== 1 ? "s" : ""} ago`;
    }

    const diffHr = Math.floor(diffMin / 60);

    if (diffHr < 24) {
        return `${diffHr} hour${diffHr !== 1 ? "s" : ""} ago`;
    }

    const diffDay = Math.floor(diffHr / 24);

    if (diffDay < 365) {
        return `${diffDay} day${diffDay !== 1 ? "s" : ""} ago`;
    }

    const diffYear = Math.floor(diffDay / 365);

    return `${diffYear} year${diffYear !== 1 ? "s" : ""} ago`;
};

module.exports = timeFormat;