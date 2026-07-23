'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { timeAgo, formatNumber } from '@/lib/utils';
import { commentsAPI, likesAPI } from '@/lib/api';
import useAuthStore from '@/store/authStore';
import { HiHandThumbUp, HiHandThumbDown, HiEllipsisVertical } from 'react-icons/hi2';
import toast from 'react-hot-toast';

function CommentItem({ comment, videoId }) {
  const [showReplies, setShowReplies] = useState(false);
  const [replies, setReplies] = useState([]);
  const [replyText, setReplyText] = useState('');
  const [isReplying, setIsReplying] = useState(false);
  const [likeStatus, setLikeStatus] = useState(null);

  async function loadReplies() {
    try {
      const { data } = await commentsAPI.replies(comment.id);
      setReplies(data.data || []);
    } catch {}
  }

  async function handleLike() {
    try {
      await likesAPI.toggle({ targetType: 'comment', targetId: comment.id, type: 'like' });
      setLikeStatus(likeStatus === 'like' ? null : 'like');
    } catch {
      toast.error('حدث خطأ');
    }
  }

  async function handleReply() {
    if (!replyText.trim()) return;
    try {
      const { data } = await commentsAPI.create(videoId, {
        content: replyText,
        parentId: comment.id,
      });
      setReplies([...replies, data.data]);
      setReplyText('');
      setIsReplying(false);
      toast.success('تم الرد');
    } catch {
      toast.error('حدث خطأ');
    }
  }

  return (
    <div className="flex gap-3 group">
      {/* Avatar */}
      <div className="w-9 h-9 rounded-full bg-purple-600 flex-shrink-0 flex items-center justify-center">
        <span className="text-sm font-semibold">{comment.username?.[0]?.toUpperCase() || '?'}</span>
      </div>

      <div className="flex-1 min-w-0">
        {/* Header */}
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-xs font-medium">@{comment.username}</span>
          <span className="text-xs text-yt-text-secondary">{timeAgo(comment.created_at)}</span>
        </div>

        {/* Content */}
        <p className="text-sm mb-1.5">{comment.content}</p>

        {/* Actions */}
        <div className="flex items-center gap-3 text-xs text-yt-text-secondary">
          <button
            onClick={handleLike}
            className={`flex items-center gap-1 hover:text-white transition-colors
              ${likeStatus === 'like' ? 'text-white' : ''}`}
          >
            <HiHandThumbUp className="w-4 h-4" />
            {comment.like_count > 0 && <span>{formatNumber(comment.like_count)}</span>}
          </button>
          <button className="hover:text-white transition-colors">
            <HiHandThumbDown className="w-4 h-4" />
          </button>
          <button
            onClick={() => setIsReplying(!isReplying)}
            className="hover:text-white transition-colors font-medium"
          >
            رد
          </button>
        </div>

        {/* Reply input */}
        {isReplying && (
          <div className="mt-2 flex gap-2">
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="أضف ردًا..."
              className="flex-1 bg-transparent border-b border-yt-border text-sm py-1 focus:border-white focus:outline-none"
              onKeyDown={(e) => e.key === 'Enter' && handleReply()}
            />
            <button
              onClick={handleReply}
              disabled={!replyText.trim()}
              className="text-sm font-medium text-yt-blue disabled:text-yt-text-secondary"
            >
              رد
            </button>
          </div>
        )}

        {/* View replies */}
        {comment.reply_count > 0 && !showReplies && (
          <button
            onClick={() => { setShowReplies(true); loadReplies(); }}
            className="text-sm text-yt-blue hover:underline mt-1"
          >
            عرض الردود
          </button>
        )}

        {/* Replies */}
        {showReplies && replies.map((reply) => (
          <div key={reply.id} className="mt-3 ml-2">
            <CommentItem comment={reply} videoId={videoId} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function CommentsSection({ videoId }) {
  const { user, isAuthenticated } = useAuthStore();
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadComments();
  }, [videoId]);

  async function loadComments() {
    try {
      setLoading(true);
      const { data } = await commentsAPI.list(videoId, { limit: 20 });
      setComments(data.data || []);
    } catch (err) {
      console.error('Failed to load comments', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleAddComment() {
    if (!isAuthenticated) {
      toast.error('يرجى تسجيل الدخول');
      return;
    }
    if (!newComment.trim()) return;

    try {
      const { data } = await commentsAPI.create(videoId, { content: newComment });
      setComments([data.data, ...comments]);
      setNewComment('');
      toast.success('تم إضافة التعليق');
    } catch {
      toast.error('حدث خطأ');
    }
  }

  return (
    <div className="mt-6">
      {/* Add comment */}
      {isAuthenticated && (
        <div className="flex gap-3 mb-6">
          <div className="w-9 h-9 rounded-full bg-purple-600 flex-shrink-0 flex items-center justify-center">
            <span className="text-sm font-semibold">{user?.display_name?.[0] || '?'}</span>
          </div>
          <div className="flex-1">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="أضف تعليقًا..."
              className="w-full bg-transparent border-b border-yt-border text-sm py-1 pb-2 focus:border-white focus:outline-none"
              onKeyDown={(e) => e.key === 'Enter' && handleAddComment()}
            />
            {newComment.trim() && (
              <div className="flex justify-end gap-3 mt-2">
                <button
                  onClick={() => setNewComment('')}
                  className="px-4 py-2 text-sm font-medium rounded-full hover:bg-yt-hover"
                >
                  إلغاء
                </button>
                <button
                  onClick={handleAddComment}
                  className="px-4 py-2 text-sm font-medium bg-yt-blue text-black rounded-full hover:bg-blue-400"
                >
                  تعليق
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Comments list */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex gap-3 animate-pulse">
              <div className="w-9 h-9 rounded-full bg-yt-hover" />
              <div className="flex-1 space-y-2">
                <div className="h-3 bg-yt-hover rounded w-24" />
                <div className="h-4 bg-yt-hover rounded w-3/4" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {comments.map((comment) => (
            <CommentItem key={comment.id} comment={comment} videoId={videoId} />
          ))}
        </div>
      )}
    </div>
  );
}
