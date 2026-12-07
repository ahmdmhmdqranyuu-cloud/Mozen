package com.muslim.azan.service

import android.media.AudioManager

/**
 * Pure JVM-testable FIFO queue and AudioFocus state machine powering the unified audio system.
 */
class FifoAudioQueue<T>(private val maxCapacity: Int = 20) {
    private data class QueuedEntry<T>(val key: String, val payload: T, val priority: Int = 0)

    private val deque = ArrayDeque<QueuedEntry<T>>()
    private val lock = Any()

    fun enqueue(key: String, payload: T): Boolean = enqueuePrioritized(key, payload, 0)

    fun enqueuePrioritized(key: String, payload: T, priority: Int): Boolean = synchronized(lock) {
        if (deque.any { it.key == key }) {
            return@synchronized false
        }
        if (deque.size >= maxCapacity) {
            // Evict lowest-priority (oldest among lowest priority) item so higher-priority alerts are preserved
            var evictIdx = 0
            var lowestPriority = Int.MAX_VALUE
            for (i in deque.indices) {
                val p = deque[i].priority
                if (p < lowestPriority) {
                    lowestPriority = p
                    evictIdx = i
                }
            }
            if (priority < lowestPriority) {
                deque.removeFirst()
            } else {
                deque.removeAt(evictIdx)
            }
        }
        val entry = QueuedEntry(key, payload, priority)
        if (priority <= 0 || deque.isEmpty()) {
            deque.addLast(entry)
        } else {
            val list = deque.toMutableList()
            val insertAt = list.indexOfFirst { it.priority < priority }
            if (insertAt >= 0) {
                list.add(insertAt, entry)
            } else {
                list.add(entry)
            }
            deque.clear()
            deque.addAll(list)
        }
        true
    }

    fun pollNext(): T? = synchronized(lock) {
        if (deque.isEmpty()) null else deque.removeFirst().payload
    }

    fun peekAll(): List<T> = synchronized(lock) {
        deque.map { it.payload }
    }

    fun size(): Int = synchronized(lock) { deque.size }

    fun removeWhere(predicate: (T) -> Boolean): Int = synchronized(lock) {
        var removed = 0
        val iter = deque.iterator()
        while (iter.hasNext()) {
            if (predicate(iter.next().payload)) {
                iter.remove()
                removed++
            }
        }
        removed
    }

    fun clear() = synchronized(lock) {
        deque.clear()
    }
}

class AudioFocusStateMachine {
    enum class FocusAction {
        NONE,
        PAUSE_TRANSIENT,
        RESUME_AFTER_TRANSIENT,
        RESTORE_VOLUME_ONLY,
        DUCK_VOLUME,
        STOP_PERMANENT
    }

    var wasPausedByTransientFocus: Boolean = false
        private set
    var isDucked: Boolean = false
        private set

    fun onFocusChange(
        focusChange: Int,
        currentlyPlaying: Boolean,
        blockedByHigherPriority: Boolean = false
    ): FocusAction {
        return when (focusChange) {
            AudioManager.AUDIOFOCUS_LOSS -> {
                wasPausedByTransientFocus = false
                isDucked = false
                FocusAction.STOP_PERMANENT
            }
            AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> {
                isDucked = false
                if (currentlyPlaying) {
                    wasPausedByTransientFocus = true
                    FocusAction.PAUSE_TRANSIENT
                } else {
                    FocusAction.NONE
                }
            }
            AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> {
                isDucked = true
                FocusAction.DUCK_VOLUME
            }
            AudioManager.AUDIOFOCUS_GAIN -> {
                val shouldResume = wasPausedByTransientFocus && !blockedByHigherPriority
                val wasDucked = isDucked
                wasPausedByTransientFocus = false
                isDucked = false
                when {
                    shouldResume -> FocusAction.RESUME_AFTER_TRANSIENT
                    wasDucked -> FocusAction.RESTORE_VOLUME_ONLY
                    else -> FocusAction.RESTORE_VOLUME_ONLY
                }
            }
            else -> FocusAction.NONE
        }
    }

    fun reset() {
        wasPausedByTransientFocus = false
        isDucked = false
    }
}
