/** wa.me link that opens WhatsApp with the message ready to send. Works on phone and desktop. */
export function whatsappUrl({ from, to, url }) {
  const text = `${from} to ${to}: compare cab, bus, train and flight on Yaanly\n${url}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
