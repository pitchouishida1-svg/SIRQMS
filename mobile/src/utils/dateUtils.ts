/**
 * Date and time utility functions for ticket management
 */

/**
 * Format a date to readable string
 * @param date ISO date string or Date object
 * @param locale 'en' or 'fr'
 * @returns Formatted date string
 */
export const formatDate = (date: string | Date, locale: string = 'en'): string => {
  const d = new Date(date);
  
  if (locale === 'fr') {
    const months = ['jan', 'fév', 'mar', 'avr', 'mai', 'juin', 'juil', 'aoû', 'sep', 'oct', 'nov', 'déc'];
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }
  
  return d.toLocaleDateString('en-US', { 
    month: 'short', 
    day: 'numeric', 
    year: 'numeric' 
  });
};

/**
 * Format time in HH:MM format
 * @param date ISO date string or Date object
 * @returns Formatted time string
 */
export const formatTime = (date: string | Date): string => {
  const d = new Date(date);
  return d.toLocaleTimeString('en-US', { 
    hour: '2-digit', 
    minute: '2-digit',
    hour12: false
  });
};

/**
 * Format date and time together
 * @param date ISO date string or Date object
 * @param locale 'en' or 'fr'
 * @returns "12 Jan 2026, 14:30" format
 */
export const formatDateTime = (date: string | Date, locale: string = 'en'): string => {
  return `${formatDate(date, locale)}, ${formatTime(date)}`;
};

/**
 * Calculate human-readable time difference (e.g., "2 hours ago", "3 days ago")
 * @param date ISO date string or Date object
 * @param locale 'en' or 'fr'
 * @returns "X hours ago" or similar
 */
export const getTicketAge = (date: string | Date, locale: string = 'en'): string => {
  const now = new Date();
  const createdDate = new Date(date);
  const diffMs = now.getTime() - createdDate.getTime();
  
  const seconds = Math.floor(diffMs / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const weeks = Math.floor(days / 7);
  const months = Math.floor(days / 30);
  
  if (locale === 'fr') {
    if (months >= 1) return `${months} mois${months > 1 ? 's' : ''} ago`;
    if (weeks >= 1) return `${weeks} semaine${weeks > 1 ? 's' : ''} ago`;
    if (days >= 1) return `${days} jour${days > 1 ? 's' : ''} ago`;
    if (hours >= 1) return `${hours}h ago`;
    if (minutes >= 1) return `${minutes}m ago`;
    return 'à l\'instant';
  }
  
  // English
  if (months >= 1) return `${months} month${months > 1 ? 's' : ''} ago`;
  if (weeks >= 1) return `${weeks} week${weeks > 1 ? 's' : ''} ago`;
  if (days >= 1) return `${days} day${days > 1 ? 's' : ''} ago`;
  if (hours >= 1) return `${hours}h ago`;
  if (minutes >= 1) return `${minutes}m ago`;
  return 'just now';
};

/**
 * Get priority badge color
 */
export const getPriorityColor = (priority: string): string => {
  const colors: Record<string, string> = {
    low: '#4caf50',
    medium: '#ff9800',
    high: '#f44336',
    urgent: '#b71c1c'
  };
  return colors[priority] || colors.medium;
};

/**
 * Get priority label with emoji
 */
export const getPriorityLabel = (priority: string, locale: string = 'en'): string => {
  const labels: Record<string, Record<string, string>> = {
    en: {
      low: '🟢 Low',
      medium: '🟡 Medium',
      high: '🔴 High',
      urgent: '🚨 Urgent'
    },
    fr: {
      low: '🟢 Basse',
      medium: '🟡 Normale',
      high: '🔴 Haute',
      urgent: '🚨 Urgente'
    }
  };
  return labels[locale]?.[priority] || labels.en[priority] || priority;
};

/**
 * Get staff availability badge info
 */
export const getStaffStatusInfo = (status: string): { icon: string; label: string; color: string } => {
  const statusMap: Record<string, { icon: string; label: string; color: string }> = {
    online: { icon: '🟢', label: 'Online', color: '#4caf50' },
    busy: { icon: '🟠', label: 'Busy', color: '#ff9800' },
    away: { icon: '🟡', label: 'Away', color: '#ffc107' },
    offline: { icon: '⚫', label: 'Offline', color: '#9e9e9e' }
  };
  return statusMap[status] || statusMap.offline;
};
