import React from 'react';
import { render, screen, act, fireEvent } from '@testing-library/react';

import toast, { Toaster } from '../src';
import { REMOVE_DELAY } from '../src/core/use-toaster';
import { prefersReducedMotion } from '../src/core/utils';

beforeEach(() => {
  toast.remove();
  jest.useFakeTimers();
});

afterEach(() => {
  act(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });
});

const waitTime = (time: number) => {
  act(() => {
    jest.advanceTimersByTime(time);
  });
};

test('toast created during pause gets its full duration after unpausing', () => {
  const { container } = render(<Toaster />);
  const root = container.querySelector('[data-rht-toaster]') as HTMLElement;

  act(() => {
    fireEvent.mouseEnter(root);
  });

  act(() => {
    toast('created mid-pause', { duration: 1000 });
  });

  // Stay paused longer than the toast duration
  waitTime(2000);
  expect(screen.queryByText('created mid-pause')).toBeInTheDocument();

  act(() => {
    fireEvent.mouseLeave(root);
  });

  // Not dismissed early
  waitTime(900);
  expect(screen.queryByText('created mid-pause')).toBeInTheDocument();

  // Dismissed after its full duration, then removed after the exit delay
  waitTime(100);
  waitTime(REMOVE_DELAY + 10);
  expect(screen.queryByText('created mid-pause')).not.toBeInTheDocument();
});

test('removeDelay: 0 removes a dismissed toast immediately', () => {
  render(<Toaster />);

  act(() => {
    toast('quick removal', { duration: Infinity, removeDelay: 0 });
  });

  expect(screen.queryByText('quick removal')).toBeInTheDocument();

  act(() => {
    toast.dismiss();
  });
  waitTime(10);

  expect(screen.queryByText('quick removal')).not.toBeInTheDocument();
});

test('duration: 0 dismisses a toast immediately', () => {
  render(<Toaster />);

  act(() => {
    toast('instant dismissal', { duration: 0 });
  });

  waitTime(10);
  waitTime(REMOVE_DELAY + 10);

  expect(screen.queryByText('instant dismissal')).not.toBeInTheDocument();
});

test('disconnects MutationObserver when a toast unmounts', () => {
  const disconnectSpy = jest.spyOn(MutationObserver.prototype, 'disconnect');

  try {
    render(<Toaster />);

    act(() => {
      toast('observed toast', { duration: Infinity });
    });

    expect(disconnectSpy).not.toHaveBeenCalled();

    act(() => {
      toast.remove();
    });

    expect(disconnectSpy).toHaveBeenCalled();
  } finally {
    disconnectSpy.mockRestore();
  }
});

test('removal uses the current toasterId after toasterId changes', () => {
  const { rerender } = render(<Toaster toasterId="first" />);

  rerender(<Toaster toasterId="second" />);

  let toastId = '';
  act(() => {
    toastId = toast.success('second toaster toast', {
      toasterId: 'second',
      duration: Infinity,
    });
  });

  expect(screen.queryByText('second toaster toast')).toBeInTheDocument();

  act(() => {
    toast.dismiss(toastId);
  });
  waitTime(REMOVE_DELAY + 10);

  expect(screen.queryByText('second toaster toast')).not.toBeInTheDocument();
});

test('toast.promise dismisses the loading toast if promise factory throws', () => {
  render(<Toaster />);
  const error = new Error('factory failed');
  let thrown: unknown;

  act(() => {
    try {
      toast.promise(
        () => {
          throw error;
        },
        {
          loading: 'Loading...',
          success: 'Success!',
        }
      );
    } catch (e) {
      thrown = e;
    }
  });

  expect(thrown).toBe(error);

  waitTime(REMOVE_DELAY + 10);

  expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
});

test('prefersReducedMotion does not cache the first result', () => {
  const original = window.matchMedia;
  const matchMediaMock = jest
    .fn()
    .mockReturnValueOnce({ matches: false })
    .mockReturnValueOnce({ matches: true });
  window.matchMedia = matchMediaMock as unknown as typeof window.matchMedia;

  try {
    expect(prefersReducedMotion()).toBe(false);
    expect(prefersReducedMotion()).toBe(true);
  } finally {
    window.matchMedia = original;
  }
});

test('prefersReducedMotion returns false when matchMedia is unavailable', () => {
  const original = window.matchMedia;
  window.matchMedia = undefined as unknown as typeof window.matchMedia;

  try {
    expect(prefersReducedMotion()).toBe(false);
  } finally {
    window.matchMedia = original;
  }
});
