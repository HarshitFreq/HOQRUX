import React, { useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Share,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as Haptics from '../utils/haptics';
import { MediaItem, UserTitleTracking } from '../services/types';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { RatingStars } from './RatingStars';
import { NativeTitleLogo } from './NativeTitleLogo';
import { getCanonicalMediaType } from '../services/api/tmdbLogo';

interface ShareCardModalProps {
  visible: boolean;
  onClose: () => void;
  mediaItem: MediaItem;
  tracking?: UserTitleTracking;
}

async function loadWebImage(src: string): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined' || !src) return null;
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function renderWebStoryPng(
  mediaItem: MediaItem,
  tracking?: UserTitleTracking
): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Base pitch-black background
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, W, H);

  // Backdrop blur wash
  const bgImg = await loadWebImage(mediaItem.backdropPath || mediaItem.posterPath);
  if (bgImg) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    const scale = Math.max(W / bgImg.width, H / bgImg.height);
    const dw = bgImg.width * scale;
    const dh = bgImg.height * scale;
    ctx.drawImage(bgImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
    ctx.restore();
  }

  // Dark gradient vignette
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(5,5,7,0.65)');
  grad.addColorStop(0.45, 'rgba(5,5,7,0.78)');
  grad.addColorStop(1, '#050507');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Centered 2:3 Poster
  const posterW = 520;
  const posterH = 780;
  const posterX = (W - posterW) / 2;
  const posterY = 270;
  const posterImg = await loadWebImage(mediaItem.posterPath);
  if (posterImg) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 40;
    ctx.drawImage(posterImg, posterX, posterY, posterW, posterH);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(posterX, posterY, posterW, posterH);
  }

  // Title
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = '900 54px Inter, -apple-system, sans-serif';
  const titleText = mediaItem.title.length > 26
    ? `${mediaItem.title.slice(0, 24)}…`
    : mediaItem.title;
  ctx.fillText(titleText, W / 2, posterY + posterH + 92);

  // Meta line
  const typeLabel =
    mediaItem.type === 'tv' ? 'Series' : mediaItem.type === 'anime' ? 'Anime' : 'Film';
  const imdbPart = mediaItem.imdbRating ? `  ·  ★ ${mediaItem.imdbRating.toFixed(1)} IMDb` : '';
  ctx.fillStyle = '#8A8A96';
  ctx.font = '600 30px Inter, -apple-system, sans-serif';
  ctx.fillText(`${mediaItem.releaseYear}  ·  ${typeLabel}${imdbPart}`, W / 2, posterY + posterH + 148);

  // User Rating
  if (tracking?.rating) {
    const fullStars = Math.floor(tracking.rating);
    const hasHalf = tracking.rating % 1 >= 0.5;
    const starsStr =
      '★'.repeat(fullStars) +
      (hasHalf ? '½' : '') +
      '☆'.repeat(Math.max(0, 5 - fullStars - (hasHalf ? 1 : 0)));
    ctx.fillStyle = '#F5A623';
    ctx.font = '700 44px Inter, -apple-system, sans-serif';
    ctx.fillText(`${starsStr}  ${tracking.rating.toFixed(1)}`, W / 2, posterY + posterH + 230);
  }

  // Personal note quote
  if (tracking?.review) {
    ctx.fillStyle = '#C4C4D0';
    ctx.font = 'italic 30px Inter, -apple-system, sans-serif';
    const note =
      tracking.review.length > 90
        ? `“${tracking.review.slice(0, 88)}…”`
        : `“${tracking.review}”`;
    ctx.fillText(note, W / 2, posterY + posterH + 305, W - 160);
  }

  // Bottom HOQRUX mark
  ctx.fillStyle = '#FF2A2A';
  ctx.font = '900 34px Inter, -apple-system, sans-serif';
  ctx.fillText('HOQRUX', W / 2, H - 110);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 1.0);
  });
}

export const ShareCardModal: React.FC<ShareCardModalProps> = ({
  visible,
  onClose,
  mediaItem,
  tracking,
}) => {
  const cardRef = useRef<any>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const origin =
    Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://hoqrux.vercel.app';
  const shareUrl = `${origin}/title/${encodeURIComponent(mediaItem.id)}`;

  const handleShareLink = async () => {
    Haptics.selectionAsync();
    try {
      if (
        Platform.OS === 'web' &&
        typeof navigator !== 'undefined' &&
        navigator.clipboard?.writeText
      ) {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
        return;
      }

      await Share.share({
        message: `${mediaItem.title} (${mediaItem.releaseYear})\n${shareUrl}`,
        url: shareUrl,
        title: mediaItem.title,
      });
    } catch (err) {
      console.warn('Share link error:', err);
    }
  };

  const typeLabel =
    mediaItem.type === 'tv' ? 'Series' : mediaItem.type === 'anime' ? 'Anime' : 'Film';
  const statusLabel =
    tracking?.status === 'completed'
      ? 'Completed'
      : tracking?.status === 'watching'
      ? 'Watching'
      : tracking?.status === 'plan_to_watch'
      ? 'Want to Watch'
      : null;

  const handleShareImage = async () => {
    if (isExporting) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsExporting(true);

    try {
      if (Platform.OS === 'web') {
        const blob = await renderWebStoryPng(mediaItem, tracking);
        if (blob) {
          const filename = `hoqrux-${mediaItem.title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .slice(0, 32)}.png`;
          const file = new File([blob], filename, { type: 'image/png' });

          if (
            typeof navigator !== 'undefined' &&
            navigator.canShare &&
            navigator.canShare({ files: [file] })
          ) {
            await navigator.share({
              files: [file],
              title: mediaItem.title,
            });
            setIsExporting(false);
            return;
          }

          // Fallback: Download PNG directly
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          setIsExporting(false);
          return;
        }
      } else if (cardRef.current) {
        const uri = await captureRef(cardRef, {
          format: 'png',
          quality: 1,
          result: 'tmpfile',
        });
        const canShareFile = await Sharing.isAvailableAsync();
        if (canShareFile) {
          await Sharing.shareAsync(uri, {
            mimeType: 'image/png',
            dialogTitle: `Share ${mediaItem.title}`,
            UTI: 'public.png',
          });
          setIsExporting(false);
          return;
        }
      }

      // Final fallback to text share
      const ratingText = tracking?.rating ? ` · ★ ${tracking.rating.toFixed(1)}/5` : '';
      await Share.share({
        message: `${mediaItem.title} (${mediaItem.releaseYear})${ratingText}\n${shareUrl}`,
        url: shareUrl,
        title: mediaItem.title,
      });
    } catch (err) {
      console.warn('Share card error:', err);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity
          activeOpacity={1}
          onPress={(e) => e.stopPropagation()}
          style={styles.modalContent}
        >
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.headerTitle}>Story Share Card</Text>
              <Text style={styles.headerSub}>9:16 format for Instagram Stories</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <Ionicons name="close" size={16} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          {/* 9:16 Instagram Story Card Preview */}
          <View style={styles.previewWrapper}>
            <View ref={cardRef} collapsable={false} style={styles.storyCard}>
              {/* Blurred / Darkened Backdrop */}
              {(mediaItem.backdropPath || mediaItem.posterPath) ? (
                <Image
                  source={{ uri: mediaItem.backdropPath || mediaItem.posterPath }}
                  style={styles.storyBackdrop}
                  contentFit="cover"
                  blurRadius={Platform.OS === 'web' ? 14 : 18}
                  cachePolicy="memory-disk"
                />
              ) : null}
              <LinearGradient
                colors={['rgba(5, 5, 7, 0.55)', 'rgba(5, 5, 7, 0.82)', '#050507']}
                locations={[0, 0.5, 1]}
                style={StyleSheet.absoluteFill}
              />

              {/* Card Body */}
              <View style={styles.storyInner}>
                {statusLabel && (
                  <View style={styles.storyStatusPill}>
                    <View style={styles.storyStatusDot} />
                    <Text style={styles.storyStatusText}>{statusLabel}</Text>
                  </View>
                )}

                <Image
                  source={{ uri: mediaItem.posterPath }}
                  style={styles.storyPoster}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />

                <View style={styles.storyLogoWrap}>
                  <NativeTitleLogo
                    mediaType={getCanonicalMediaType(mediaItem)}
                    id={mediaItem.tmdbId || mediaItem.id}
                    title={mediaItem.title}
                    originalLanguage={mediaItem.originalLanguage}
                    maxHeight={32}
                    containerStyle={{ alignItems: 'center' }}
                    fallbackTextStyle={styles.storyTitleFallback}
                  />
                </View>

                <Text style={styles.storyMeta} numberOfLines={1}>
                  {mediaItem.releaseYear} · {typeLabel}
                  {mediaItem.imdbRating ? ` · ★ ${mediaItem.imdbRating.toFixed(1)} IMDb` : ''}
                </Text>

                {tracking?.rating ? (
                  <View style={styles.storyRatingRow}>
                    <RatingStars rating={tracking.rating} size={14} showNumeric={false} />
                    <Text style={styles.storyRatingNum}>{tracking.rating.toFixed(1)}</Text>
                  </View>
                ) : null}

                {tracking?.review ? (
                  <Text style={styles.storyQuote} numberOfLines={2}>
                    “{tracking.review}”
                  </Text>
                ) : null}

                <View style={styles.storyBrandFooter}>
                  <Text style={styles.storyBrandText}>HOQRUX</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Shareable Direct Link Row */}
          <TouchableOpacity
            style={styles.linkBox}
            onPress={handleShareLink}
            activeOpacity={0.75}
          >
            <Ionicons name="link-outline" size={14} color={colors.textMuted} />
            <Text style={styles.linkText} numberOfLines={1}>
              {shareUrl.replace(/^https?:\/\//, '')}
            </Text>
            <Text style={[styles.copyBadge, copiedLink && styles.copyBadgeActive]}>
              {copiedLink ? 'Copied ✓' : Platform.OS === 'web' ? 'Copy' : 'Share'}
            </Text>
          </TouchableOpacity>

          {/* Action Buttons: Story Card + Share Link */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleShareImage}
              disabled={isExporting}
              style={styles.shareButton}
            >
              {isExporting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="logo-instagram" size={15} color="#FFFFFF" />
                  <Text style={styles.shareButtonText}>
                    {Platform.OS === 'web' ? 'Story PNG' : 'Story Card'}
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleShareLink}
              style={styles.linkShareButton}
            >
              <Ionicons name="share-social-outline" size={15} color={colors.textPrimary} />
              <Text style={styles.linkShareButtonText}>
                {copiedLink ? 'Copied' : 'Share Link'}
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 5, 7, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  modalContent: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: 6,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  headerTitle: {
    fontFamily: typography.fontBlack,
    color: colors.textPrimary,
    fontSize: 15,
  },
  headerSub: {
    fontFamily: typography.fontBody,
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  closeBtn: {
    padding: 6,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 4,
    backgroundColor: colors.surfaceElevated,
  },
  previewWrapper: {
    alignItems: 'center',
    marginBottom: 14,
  },
  storyCard: {
    width: 248,
    height: 440,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: colors.void,
    borderWidth: 1,
    borderColor: colors.borderLight,
    position: 'relative',
  },
  storyBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.45,
  },
  storyInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 18,
  },
  storyStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 2,
    backgroundColor: 'rgba(5, 5, 7, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    marginBottom: 12,
  },
  storyStatusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: colors.accent,
  },
  storyStatusText: {
    fontFamily: typography.fontBold,
    fontSize: 9,
    color: colors.textPrimary,
    letterSpacing: 0.6,
  },
  storyPoster: {
    width: 128,
    height: 192,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    backgroundColor: colors.surfaceElevated,
    marginBottom: 14,
  },
  storyLogoWrap: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 6,
  },
  storyTitleFallback: {
    fontFamily: typography.fontBlack,
    fontSize: 17,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  storyMeta: {
    fontFamily: typography.fontMedium,
    fontSize: 10.5,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 8,
  },
  storyRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  storyRatingNum: {
    fontFamily: typography.fontBold,
    fontSize: 11,
    color: colors.starYellow,
  },
  storyQuote: {
    fontFamily: typography.fontBody,
    fontSize: 10.5,
    fontStyle: 'italic',
    color: '#D0D0DC',
    textAlign: 'center',
    lineHeight: 15,
    marginTop: 2,
  },
  storyBrandFooter: {
    position: 'absolute',
    bottom: 14,
    alignItems: 'center',
  },
  storyBrandText: {
    fontFamily: typography.fontBrand,
    fontSize: 13,
    color: colors.accent,
    letterSpacing: 1.5,
  },
  linkBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.void,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 4,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 10,
  },
  linkText: {
    flex: 1,
    fontFamily: typography.fontMedium,
    fontSize: 11,
    color: colors.textSecondary,
  },
  copyBadge: {
    fontFamily: typography.fontBold,
    fontSize: 10.5,
    color: colors.textPrimary,
  },
  copyBadgeActive: {
    color: colors.accent,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  shareButton: {
    flex: 1.2,
    backgroundColor: colors.accent,
    paddingVertical: 11,
    borderRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  shareButtonText: {
    fontFamily: typography.fontBlack,
    color: '#FFFFFF',
    fontSize: 12,
    letterSpacing: 0.3,
  },
  linkShareButton: {
    flex: 1,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingVertical: 11,
    borderRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  linkShareButtonText: {
    fontFamily: typography.fontBold,
    color: colors.textPrimary,
    fontSize: 12,
  },
});
