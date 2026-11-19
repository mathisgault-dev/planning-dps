/* Formation continue : lieu et horaires écrits à la verticale (de bas en haut) */
.tp-vertical {
  writing-mode: vertical-rl;
  transform: rotate(180deg);
  white-space: pre;
  margin: 0 auto;
  font-size: 12px;
  line-height: 1.5;
}

/* Formation continue : excusé barré */
.tp-participant.tp-excuse {
  text-decoration: line-through;
}

/* "ext" en rouge devant un renfort extérieur */
.tp-ext {
  color: #e00000;
  font-weight: 400;
  margin-right: 3px;
}
