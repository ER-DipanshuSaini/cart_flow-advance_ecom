import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Star,
  ThumbsUp,
  Edit3,
  ShieldCheck,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Check,
  Maximize2
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import {
  listProductReviewsApi,
  mapProductReview,
  markReviewHelpfulApi,
  submitProductReviewApi,
} from '../../../services/catalogApi';
import Button from '../Button/Button';
import Modal from '../Modal/Modal';
import WaveLoader from '../Loader/Loader';
import WriteReviewModal from './WriteReviewModal';
import './ProductReviews.css';

// Reusable 5-Star Visual Renderer with 0.5 Half-Star Support
export function StarRatingDisplay({ rating = 0, size = 15 }) {
  return (
    <div className="cf-star-display-row" aria-label={`Rated ${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((starIndex) => {
        const isFull = rating >= starIndex;
        const isHalf = !isFull && rating >= starIndex - 0.5;

        if (isHalf) {
          return (
            <span
              key={starIndex}
              className="cf-half-star-wrap"
              style={{ width: size, height: size }}
            >
              <Star size={size} fill="none" color="var(--cf-accent-warning)" className="cf-star-svg-fixed" />
              <span className="cf-half-star-fill">
                <Star size={size} fill="var(--cf-accent-warning)" color="var(--cf-accent-warning)" className="cf-star-svg-fixed" />
              </span>
            </span>
          );
        }

        return (
          <Star
            key={starIndex}
            size={size}
            fill={isFull ? 'var(--cf-accent-warning)' : 'none'}
            color="var(--cf-accent-warning)"
          />
        );
      })}
    </div>
  );
}

export default function ProductReviews({
  productId,
  productTitle = 'Product',
  baseRating = 0,
  baseReviewCount = 0,
  onSummaryChange,
}) {
  const navigate = useNavigate();
  const { customer } = useAuth();

  const [reviews, setReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [canWriteReview, setCanWriteReview] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [helpfulBusyId, setHelpfulBusyId] = useState(null);

  // Filters & Pagination State
  const [searchParams] = useSearchParams();
  const isUserReviewView = searchParams.get('view') === 'user-review';
  const [activeStarFilter, setActiveStarFilter] = useState('ALL'); // 'ALL' | 'MINE' | 5 | 4 | 3 | 2 | 1
  const [sortBy, setSortBy] = useState('helpful'); // 'helpful' | 'recent' | 'highest' | 'lowest'
  const [currentPage, setCurrentPage] = useState(1);
  const REVIEWS_PER_PAGE = 3;

  const isOwnReview = (rev) =>
    Boolean(rev.isOwn || (customer && rev.userId && rev.userId === customer.id));

  const ownReviewsCount = useMemo(
    () => reviews.filter((r) => isOwnReview(r)).length,
    [reviews, customer]
  );

  // Modals State
  const [writeModalOpen, setWriteModalOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(null);

  const allReviewPhotos = useMemo(() => {
    const items = [];
    reviews.forEach((rev) => {
      (rev.images || []).forEach((img) => {
        if (!img?.url) return;
        items.push({
          url: img.url,
          reviewId: rev.id,
          reviewerName: rev.userName,
          avatar: rev.avatar,
          rating: rev.rating,
          comment: rev.comment,
          date: rev.date,
          verifiedBuyer: rev.verifiedBuyer,
        });
      });
    });
    return items;
  }, [reviews]);

  const activeLightboxPhoto =
    lightboxIndex !== null && allReviewPhotos[lightboxIndex]
      ? allReviewPhotos[lightboxIndex]
      : null;

  // Fetch reviews from backend API
  useEffect(() => {
    if (!productId) return;
    let cancelled = false;
    setLoadingReviews(true);
    listProductReviewsApi(productId)
      .then((res) => {
        if (cancelled) return;
        const payload = res?.data || {};
        const rows = Array.isArray(payload.reviews) ? payload.reviews : [];
        setReviews(rows.map(mapProductReview).filter(Boolean));
        setCanWriteReview(Boolean(payload.can_write_review));
        if (payload.summary) {
          onSummaryChange?.(payload.summary);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setReviews([]);
          setCanWriteReview(false);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingReviews(false);
      });
    return () => {
      cancelled = true;
    };
  }, [productId, customer?.id]);

  // Submit Review Handler (called by shared WriteReviewModal)
  const handleSubmitReview = async ({ rating, comment, images }) => {
    if (!productId || submittingReview) return;
    setSubmittingReview(true);
    setSubmitError('');
    try {
      const res = await submitProductReviewApi(productId, { rating, comment, images });
      const created = mapProductReview(res?.data?.review);
      if (created) {
        setReviews((prev) => [created, ...prev]);
      }
      setCanWriteReview(false);
      setWriteModalOpen(false);
      setCurrentPage(1);
      if (res?.data?.summary) {
        onSummaryChange?.(res.data.summary);
      }
    } catch (err) {
      setSubmitError(err?.message || 'Could not submit review. Please try again.');
    } finally {
      setSubmittingReview(false);
    }
  };

  // Thumbs up / Helpful handler
  const handleHelpfulClick = async (review) => {
    if (!customer) {
      navigate('/login');
      return;
    }
    if (review.helpfulByMe || helpfulBusyId === review.id) return;
    setHelpfulBusyId(review.id);
    try {
      const res = await markReviewHelpfulApi(review.id);
      const nextCount = Number(res?.data?.helpful_count ?? review.helpfulCount + 1);
      setReviews((prev) =>
        prev.map((r) =>
          r.id === review.id ? { ...r, helpfulCount: nextCount, helpfulByMe: true } : r
        )
      );
    } catch {
      // keep existing state on transient failure
    } finally {
      setHelpfulBusyId(null);
    }
  };

  // Calculate Rating Statistics
  const ratingStats = useMemo(() => {
    const total = reviews.length;
    if (total === 0) {
      return {
        avg: baseRating,
        totalCount: baseReviewCount,
        counts: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
        percents: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
      };
    }

    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let sum = 0;

    reviews.forEach((r) => {
      const bucket = Math.min(5, Math.max(1, Math.round(r.rating)));
      counts[bucket] = (counts[bucket] || 0) + 1;
      sum += r.rating;
    });

    const avg = (sum / total).toFixed(1);
    const percents = {
      5: Math.round((counts[5] / total) * 100),
      4: Math.round((counts[4] / total) * 100),
      3: Math.round((counts[3] / total) * 100),
      2: Math.round((counts[2] / total) * 100),
      1: Math.round((counts[1] / total) * 100),
    };

    return {
      avg: Number(avg),
      totalCount: total,
      counts,
      percents,
    };
  }, [reviews, baseRating, baseReviewCount]);

  // Filter and Sort Reviews (always pin logged-in user's own review(s) on top)
  const filteredAndSortedReviews = useMemo(() => {
    let result = [...reviews];

    if (activeStarFilter === 'MINE') {
      result = result.filter((r) => isOwnReview(r));
    } else if (activeStarFilter !== 'ALL') {
      result = result.filter((r) => Math.round(r.rating) === activeStarFilter);
    }

    result.sort((a, b) => {
      const aOwn = isOwnReview(a);
      const bOwn = isOwnReview(b);
      if (aOwn !== bOwn) return aOwn ? -1 : 1;

      if (sortBy === 'helpful') return b.helpfulCount - a.helpfulCount;
      if (sortBy === 'recent') {
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      }
      if (sortBy === 'highest') return b.rating - a.rating;
      if (sortBy === 'lowest') return a.rating - b.rating;
      return 0;
    });

    return result;
  }, [reviews, activeStarFilter, sortBy, customer]);

  // Deep-link scroll & highlight when navigated via ?view=user-review
  useEffect(() => {
    if (!isUserReviewView) return;
    setActiveStarFilter('ALL');
    setCurrentPage(1);
    const ownRev = filteredAndSortedReviews.find((r) => isOwnReview(r));
    const timer = setTimeout(() => {
      const targetEl = ownRev
        ? document.getElementById(`review-${ownRev.id}`)
        : document.getElementById('cf-reviews-anchor');
      if (targetEl) targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);
    return () => clearTimeout(timer);
  }, [isUserReviewView]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(filteredAndSortedReviews.length / REVIEWS_PER_PAGE));
  const paginatedReviews = useMemo(() => {
    const start = (currentPage - 1) * REVIEWS_PER_PAGE;
    return filteredAndSortedReviews.slice(start, start + REVIEWS_PER_PAGE);
  }, [filteredAndSortedReviews, currentPage]);

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
      const elem = document.getElementById('cf-reviews-anchor');
      if (elem) elem.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section className="cf-reviews-section" id="cf-reviews-anchor">
      {/* 1. Header Row */}
      <div className="cf-section-title-row">
        <div>
          <span className="cf-section-pretitle">Verified Community Insights</span>
          <h2 className="cf-section-headline">Ratings &amp; Reviews</h2>
        </div>

        {/* Write a Review Button ONLY visible to verified buyers who purchased the item */}
        {canWriteReview && (
          <div className="cf-reviews-head-action">
            <Button
              variant="primary"
              icon={Edit3}
              onClick={() => setWriteModalOpen(true)}
            >
              Write a Review
            </Button>
          </div>
        )}
      </div>

      {/* 2. Main Reviews Dashboard Layout */}
      <div className="cf-reviews-layout-grid">
        {/* Left Column: Score Breakdown */}
        <div className="cf-reviews-sidebar">
          <div className="cf-score-summary-card">
            <div className="cf-score-main-flex">
              <div className="cf-score-number">{ratingStats.avg.toFixed(1)}</div>
              <div className="cf-score-stars-col">
                <StarRatingDisplay rating={ratingStats.avg} size={18} />
                <span className="cf-score-total-txt">
                  {ratingStats.totalCount} Verified Ratings
                </span>
              </div>
            </div>

            {/* Clickable Star Breakdown Bars */}
            <div className="cf-star-breakdown-list">
              {[5, 4, 3, 2, 1].map((star) => (
                <button
                  key={star}
                  type="button"
                  className={`cf-star-bar-btn ${activeStarFilter === star ? 'is-selected' : ''}`}
                  onClick={() => {
                    setActiveStarFilter(activeStarFilter === star ? 'ALL' : star);
                    setCurrentPage(1);
                  }}
                  title={`Filter by ${star} Stars`}
                >
                  <span className="cf-star-bar-label">
                    {star} <Star size={11} fill="currentColor" color="currentColor" />
                  </span>
                  <div className="cf-star-bar-track">
                    <div
                      className="cf-star-bar-fill"
                      style={{ width: `${ratingStats.percents[star]}%` }}
                    />
                  </div>
                  <span className="cf-star-bar-pct">{ratingStats.counts[star]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Review Controls, List, and Pagination */}
        <div className="cf-reviews-main-col">
          {/* Controls Bar */}
          <div className="cf-reviews-controls-bar">
            <div className="cf-reviews-filter-pills">
              <button
                type="button"
                className={`cf-filter-pill ${activeStarFilter === 'ALL' ? 'is-active' : ''}`}
                onClick={() => {
                  setActiveStarFilter('ALL');
                  setCurrentPage(1);
                }}
              >
                All ({reviews.length})
              </button>
              {ownReviewsCount > 0 && (
                <button
                  type="button"
                  className={`cf-filter-pill ${activeStarFilter === 'MINE' ? 'is-active' : ''}`}
                  onClick={() => {
                    setActiveStarFilter(activeStarFilter === 'MINE' ? 'ALL' : 'MINE');
                    setCurrentPage(1);
                  }}
                >
                  Your Review ({ownReviewsCount})
                </button>
              )}
              {[5, 4, 3].map((star) => (
                <button
                  key={star}
                  type="button"
                  className={`cf-filter-pill ${activeStarFilter === star ? 'is-active' : ''}`}
                  onClick={() => {
                    setActiveStarFilter(activeStarFilter === star ? 'ALL' : star);
                    setCurrentPage(1);
                  }}
                >
                  {star} ★ ({ratingStats.counts[star]})
                </button>
              ))}
            </div>

            <div className="cf-reviews-sort-wrap">
              <span className="cf-sort-label">Sort By:</span>
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setCurrentPage(1);
                }}
                className="cf-sort-select"
              >
                <option value="helpful">Most Helpful</option>
                <option value="recent">Most Recent</option>
                <option value="highest">Highest Rating</option>
                <option value="lowest">Lowest Rating</option>
              </select>
            </div>
          </div>

          {/* Active Filter Notice */}
          {activeStarFilter !== 'ALL' && (
            <div className="cf-active-filter-strip">
              <span>
                Showing only{' '}
                <strong>
                  {activeStarFilter === 'MINE' ? 'Your Review' : `${activeStarFilter}-Star`}
                </strong>{' '}
                reviews
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveStarFilter('ALL');
                  setCurrentPage(1);
                }}
                className="cf-clear-filter-btn"
              >
                Clear Filter ✕
              </button>
            </div>
          )}

          {/* Reviews List */}
          <div className="cf-reviews-cards-stack">
            {loadingReviews ? (
              <div className="cf-reviews-empty">
                <WaveLoader size="md" variant="primary" />
                <h4>Loading reviews...</h4>
                <p>Fetching verified customer ratings for {productTitle}.</p>
              </div>
            ) : reviews.length === 0 ? (
              <div className="cf-reviews-empty">
                <AlertCircle size={32} />
                <h4>No reviews yet</h4>
                <p>Be the first verified buyer to share feedback on {productTitle}.</p>
                {canWriteReview && (
                  <Button variant="primary" size="sm" icon={Edit3} onClick={() => setWriteModalOpen(true)}>
                    Write a Review
                  </Button>
                )}
              </div>
            ) : paginatedReviews.length === 0 ? (
              <div className="cf-reviews-empty">
                <AlertCircle size={32} />
                <h4>No reviews match this filter</h4>
                <p>Try resetting the filter to view all verified reviews.</p>
                <Button variant="secondary" size="sm" onClick={() => setActiveStarFilter('ALL')}>
                  Reset Filter
                </Button>
              </div>
            ) : (
              paginatedReviews.map((rev) => {
                const own = isOwnReview(rev);
                const isHighlighted = own && isUserReviewView;
                return (
                <article
                  key={rev.id}
                  id={`review-${rev.id}`}
                  className={`cf-client-review-card ${own ? 'is-own-review' : ''} ${
                    isHighlighted ? 'is-highlighted-review' : ''
                  }`}
                >
                  {/* Card Header: Avatar, Name, Date & Individual 5-Star Rating (with 0.5 fill) */}
                  <div className="cf-client-review-header">
                    <div className="cf-client-avatar-row">
                      <div className="cf-client-avatar">{rev.avatar}</div>
                      <div>
                        <div className="cf-client-name-row">
                          <span className="cf-client-name">{rev.userName}</span>
                          {own && <span className="cf-your-review-pill">Your Review</span>}
                          {rev.verifiedBuyer && (
                            <span className="cf-verified-buyer-pill">
                              <Check size={11} strokeWidth={3} /> Verified Buyer
                            </span>
                          )}
                        </div>
                        <span className="cf-client-meta-info">{rev.date}</span>
                      </div>
                    </div>

                    {/* Individual 5-Star Rating Display on Right Top */}
                    <div className="cf-review-card-stars-wrap">
                      <StarRatingDisplay rating={rev.rating} size={15} />
                      <span className="cf-review-rating-num">{rev.rating.toFixed(1)}</span>
                    </div>
                  </div>

                  {/* Description */}
                  {rev.comment && <p className="cf-review-body">{rev.comment}</p>}

                  {/* Individual Customer Images attached to this specific review */}
                  {rev.images && rev.images.length > 0 && (
                    <div className="cf-review-individual-images">
                      {rev.images.map((img, imgIdx) => (
                        <button
                          key={imgIdx}
                          type="button"
                          className="cf-review-individual-thumb"
                          onClick={() => {
                            const foundIdx = allReviewPhotos.findIndex(
                              (p) => p.reviewId === rev.id && p.url === img.url
                            );
                            setLightboxIndex(foundIdx >= 0 ? foundIdx : 0);
                          }}
                          title="Click to preview review photo"
                        >
                          <img src={img.url} alt={`${rev.userName} review`} />
                          <span className="cf-thumb-zoom-icon">
                            <Maximize2 size={13} />
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Card Footer */}
                  <div className="cf-review-footer">
                    <button
                      type="button"
                      className={`cf-helpful-action-btn ${rev.helpfulByMe ? 'is-voted' : ''}`}
                      onClick={() => handleHelpfulClick(rev)}
                      disabled={rev.helpfulByMe || helpfulBusyId === rev.id}
                    >
                      <ThumbsUp size={13} fill={rev.helpfulByMe ? 'currentColor' : 'none'} />
                      <span>
                        {rev.helpfulByMe ? 'Marked as Helpful' : 'Helpful'} ({rev.helpfulCount})
                      </span>
                    </button>
                    <span className="cf-review-verified-text">
                      <ShieldCheck size={12} /> Certified Purchase by CartFlow Atelier
                    </span>
                  </div>
                </article>
                );
              })
            )}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="cf-reviews-pagination-bar">
              <span className="cf-pagination-status">
                Showing <strong>{(currentPage - 1) * REVIEWS_PER_PAGE + 1}</strong> to{' '}
                <strong>
                  {Math.min(currentPage * REVIEWS_PER_PAGE, filteredAndSortedReviews.length)}
                </strong>{' '}
                of <strong>{filteredAndSortedReviews.length}</strong> reviews
              </span>

              <div className="cf-pagination-controls">
                <button
                  type="button"
                  className="cf-page-btn cf-page-prev"
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  aria-label="Previous Page"
                >
                  <ChevronLeft size={16} /> Prev
                </button>

                <div className="cf-page-numbers-group">
                  {[...Array(totalPages)].map((_, idx) => {
                    const pageNum = idx + 1;
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        className={`cf-page-num-btn ${pageNum === currentPage ? 'is-active' : ''}`}
                        onClick={() => handlePageChange(pageNum)}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  className="cf-page-btn cf-page-next"
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  aria-label="Next Page"
                >
                  Next <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. Lightbox Modal for All Customer Review Photos + Review Caption */}
      <Modal
        isOpen={Boolean(activeLightboxPhoto)}
        onClose={() => setLightboxIndex(null)}
        title={
          activeLightboxPhoto
            ? `Customer Review Photos (${lightboxIndex + 1} / ${allReviewPhotos.length})`
            : 'Customer Review Photos'
        }
        maxWidth="740px"
      >
        {activeLightboxPhoto && (
          <div className="cf-lightbox-modal-content">
            <div className="cf-lightbox-image-box">
              <img
                src={activeLightboxPhoto.url}
                alt={`Review by ${activeLightboxPhoto.reviewerName}`}
              />

              {allReviewPhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    className="cf-lightbox-nav-btn cf-lightbox-prev"
                    onClick={() =>
                      setLightboxIndex(
                        (prev) => (prev - 1 + allReviewPhotos.length) % allReviewPhotos.length
                      )
                    }
                    aria-label="Previous photo"
                  >
                    <ChevronLeft size={20} />
                  </button>

                  <button
                    type="button"
                    className="cf-lightbox-nav-btn cf-lightbox-next"
                    onClick={() =>
                      setLightboxIndex((prev) => (prev + 1) % allReviewPhotos.length)
                    }
                    aria-label="Next photo"
                  >
                    <ChevronRight size={20} />
                  </button>
                </>
              )}
            </div>

            {allReviewPhotos.length > 1 && (
              <div className="cf-lightbox-thumbs-strip">
                {allReviewPhotos.map((photo, idx) => (
                  <button
                    key={`${photo.reviewId}-${idx}`}
                    type="button"
                    className={`cf-lightbox-thumb-btn ${idx === lightboxIndex ? 'is-active' : ''}`}
                    onClick={() => setLightboxIndex(idx)}
                    title={`Photo by ${photo.reviewerName}`}
                  >
                    <img src={photo.url} alt={`Review by ${photo.reviewerName}`} />
                  </button>
                ))}
              </div>
            )}

            <div className="cf-lightbox-review-card">
              <div className="cf-lightbox-meta-row">
                <div className="cf-lightbox-author">
                  <span className="cf-lightbox-avatar">{activeLightboxPhoto.avatar}</span>
                  <div className="cf-lightbox-user">
                    <div className="cf-lightbox-name-line">
                      <strong>{activeLightboxPhoto.reviewerName}</strong>
                      {activeLightboxPhoto.verifiedBuyer && (
                        <span className="cf-verified-buyer-pill">
                          <Check size={10} strokeWidth={3} /> Verified Buyer
                        </span>
                      )}
                    </div>
                    <span className="cf-lightbox-date">{activeLightboxPhoto.date}</span>
                  </div>
                </div>
                <div className="cf-review-card-stars-wrap">
                  <StarRatingDisplay rating={activeLightboxPhoto.rating} size={14} />
                  <span className="cf-review-rating-num">
                    {Number(activeLightboxPhoto.rating).toFixed(1)}
                  </span>
                </div>
              </div>

              {activeLightboxPhoto.comment && (
                <p className="cf-lightbox-review-caption">
                  “{activeLightboxPhoto.comment}”
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* 4. Shared Write a Review Modal */}
      <WriteReviewModal
        isOpen={writeModalOpen}
        onClose={() => {
          setWriteModalOpen(false);
          setSubmitError('');
        }}
        productTitle={productTitle}
        onSubmitReview={handleSubmitReview}
        submitting={submittingReview}
        submitError={submitError}
      />
    </section>
  );
}
