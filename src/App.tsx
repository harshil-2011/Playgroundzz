/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Home, LayoutGrid, Users, User, WifiOff } from 'lucide-react';
import { getGameById } from './data/games';
import {
  loadFriends,
  loadHistory,
  loadProfile,
  recordCompletedMatch,
  resetAllOfflineData,
  saveFriends,
  saveProfile,
} from './lib/storage';
import { useMultiplayerRoom } from './hooks/useMultiplayerRoom';
import { useOnlineStatus } from './hooks/usePWA';
import type {
  AppScreen,
  FriendRecord,
  GameCategory,
  GameDefinition,
  MatchRecord,
  PlayerProfile,
} from './shared/types';
import { HomeScreen } from './screens/HomeScreen';
import { LibraryScreen } from './screens/LibraryScreen';
import { LobbyScreen } from './screens/LobbyScreen';
import { GameplayScreen } from './screens/GameplayScreen';
import { FriendsScreen } from './screens/FriendsScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { GameDetailModal } from './components/GameDetailModal';
import { JoinRoomModal } from './components/JoinRoomModal';
import { LiveDemoModal } from './components/LiveDemoModal';

const NAV_ITEMS: Array<{
  id: 'home' | 'library' | 'friends' | 'profile';
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'library', label: 'Library', icon: LayoutGrid },
  { id: 'friends', label: 'Friends', icon: Users },
  { id: 'profile', label: 'Profile', icon: User },
];

export default function App() {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [history, setHistory] = useState<MatchRecord[]>(() => loadHistory());
  const [friends, setFriends] = useState<FriendRecord[]>(() => loadFriends());
  const [screen, setScreen] = useState<AppScreen>('home');
  const [libraryCategory, setLibraryCategory] = useState<GameCategory | 'All'>('All');
  const [selectedGameModal, setSelectedGameModal] = useState<GameDefinition | null>(null);
  const [joinOpen, setJoinOpen] = useState(false);
  const [demoState, setDemoState] = useState<{ open: boolean; gameId?: string }>({
    open: false,
  });

  const isOnline = useOnlineStatus();
  const mp = useMultiplayerRoom(profile);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const joinCode = params.get('join');
    if (joinCode) {
      mp.joinRoom(joinCode);
      window.history.replaceState({}, '', window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mp.room) {
      if (screen === 'lobby' || screen === 'gameplay') {
        setScreen('home');
      }
      return;
    }
    if (mp.room.status === 'PLAYING' && mp.room.session) {
      setScreen('gameplay');
      setJoinOpen(false);
    } else if (screen !== 'lobby' && screen !== 'gameplay') {
      setScreen('lobby');
      setJoinOpen(false);
    }
  }, [mp.room, screen]);

  const handleUpdateProfile = useCallback((patch: Partial<PlayerProfile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      saveProfile(next);
      return next;
    });
  }, []);

  const handleHostGame = useCallback(
    (gameId: string, localOnly = false) => {
      mp.createRoom(gameId, undefined, localOnly);
    },
    [mp]
  );

  const handleOpenDemo = useCallback((gameId?: string) => {
    setDemoState({ open: true, gameId });
  }, []);

  const handleMatchFinished = useCallback(
    (summary: {
      gameId: string;
      durationMinutes: number;
      winnerName: string;
      players: Array<{
        id: string;
        name: string;
        avatarEmoji: string;
        avatarColor: string;
        score: number;
      }>;
      roomCode: string;
      mode: 'lan' | 'local';
    }) => {
      const res = recordCompletedMatch({
        ...summary,
        myId: profile.id,
        myName: profile.username,
      });
      setProfile({ ...res.profile });
      setHistory(loadHistory());
      setFriends(loadFriends());
      return { xpEarned: res.xpEarned, newlyUnlocked: res.newlyUnlocked };
    },
    [profile.id, profile.username]
  );

  const handleAddFriend = useCallback((friend: FriendRecord) => {
    setFriends((prev) => {
      const next = [friend, ...prev];
      saveFriends(next);
      return next;
    });
  }, []);

  const handleRemoveFriend = useCallback((id: string) => {
    setFriends((prev) => {
      const next = prev.filter((f) => f.id !== id);
      saveFriends(next);
      return next;
    });
  }, []);

  const handleQuickStartWithFriend = useCallback(
    (friend: FriendRecord) => {
      mp.createRoom(friend.favoriteGameId, undefined, true);
      window.setTimeout(() => {
        mp.addLocalPlayer(friend.name, friend.avatarEmoji, friend.avatarColor);
      }, 60);
    },
    [mp]
  );

  const handleResetData = useCallback(() => {
    const fresh = resetAllOfflineData();
    setProfile(fresh);
    setHistory([]);
    setFriends([]);
  }, []);

  const handlePrimaryNavAction = () => {
    if (mp.room) {
      setScreen(mp.room.status === 'PLAYING' ? 'gameplay' : 'lobby');
    } else {
      handleHostGame('hide-and-seek');
    }
  };

  return (
    <div className="min-h-dvh bg-[#08090B] text-[#F6F8F5] flex flex-col">
      {/* Clean 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-16 border-b border-[#232831] bg-[#08090B]/92 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1380px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <button
            onClick={() => setScreen('home')}
            className="font-display text-lg font-extrabold tracking-tight text-[#F6F8F5] whitespace-nowrap shrink-0 cursor-pointer"
          >
            PLAYGROUND
          </button>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium">
            {NAV_ITEMS.map((item) => {
              const active = screen === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setScreen(item.id)}
                  className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#C3FF2A] text-[#F6F8F5]'
                      : 'border-transparent text-[#8B94A3] hover:text-[#F6F8F5]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              onClick={handlePrimaryNavAction}
              className="min-h-[40px] px-4 rounded-xl bg-[#C3FF2A] text-xs font-semibold text-[#08090B] hover:bg-[#B2F018] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {mp.room ? `Room ${mp.room.code}` : 'Start Room'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-24 md:pb-12">
        {!isOnline && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-4 py-2.5 text-xs font-medium text-[#F59E0B]">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>Offline mode active — all 15 games, live demo, and Pass & Play remain ready.</span>
          </div>
        )}

        {screen === 'home' && (
          <HomeScreen
            profile={profile}
            history={history}
            friends={friends}
            onJoinRoom={() => {
              mp.setError(null);
              mp.refreshRooms();
              setJoinOpen(true);
            }}
            onOpenGame={(id) => setSelectedGameModal(getGameById(id))}
            onQuickHost={(id) => handleHostGame(id)}
            onOpenDemo={handleOpenDemo}
            onBrowseCategory={(cat) => {
              setLibraryCategory(cat);
              setScreen('library');
            }}
            onOpenFriends={() => setScreen('friends')}
          />
        )}

        {screen === 'library' && (
          <LibraryScreen
            key={libraryCategory}
            initialCategory={libraryCategory}
            onOpenGame={(game) => setSelectedGameModal(game)}
            onQuickHost={(id, localOnly) => handleHostGame(id, localOnly)}
            onOpenDemo={handleOpenDemo}
          />
        )}

        {screen === 'lobby' && mp.room && (
          <LobbyScreen
            room={mp.room}
            profile={profile}
            friends={friends}
            onLeave={() => {
              mp.leaveRoom();
              setScreen('home');
            }}
            onSelectGame={mp.selectGame}
            onUpdateConfig={mp.updateConfig}
            onUpdatePlayer={mp.updatePlayer}
            onAddLocalPlayer={mp.addLocalPlayer}
            onKickPlayer={mp.kickPlayer}
            onStartGame={mp.startGame}
          />
        )}

        {screen === 'gameplay' && mp.room && (
          <GameplayScreen
            room={mp.room}
            profile={profile}
            isHost={mp.room.hostId === profile.id}
            onAction={mp.gameAction}
            onReturnLobby={() => {
              if (mp.room?.hostId === profile.id) {
                mp.returnToLobby();
              }
              setScreen('lobby');
            }}
            onLeave={() => {
              mp.leaveRoom();
              setScreen('home');
            }}
            incomingStroke={mp.incomingStroke}
            clearCanvasNonce={mp.clearCanvasNonce}
            onEmitStroke={mp.emitStroke}
            onClearCanvas={mp.emitClearCanvas}
            onMatchFinished={handleMatchFinished}
          />
        )}

        {screen === 'friends' && (
          <FriendsScreen
            friends={friends}
            nearbyRooms={mp.nearbyRooms}
            onRefreshRooms={mp.refreshRooms}
            onJoinRoom={(code) => mp.joinRoom(code)}
            onAddFriend={handleAddFriend}
            onRemoveFriend={handleRemoveFriend}
            onQuickStartWithFriend={handleQuickStartWithFriend}
          />
        )}

        {screen === 'profile' && (
          <ProfileScreen
            profile={profile}
            history={history}
            onUpdateProfile={handleUpdateProfile}
            onResetData={handleResetData}
            onQuickHost={(id) => handleHostGame(id)}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Navigation */}
      <nav
        aria-label="Primary navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe border-t border-[#232831] bg-[#08090B]/95 backdrop-blur-md grid grid-cols-4 items-center"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = screen === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setScreen(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                active ? 'text-[#C3FF2A]' : 'text-[#8B94A3]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium leading-none">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <GameDetailModal
        game={selectedGameModal}
        onClose={() => setSelectedGameModal(null)}
        onHostGame={(gameId, localOnly) => handleHostGame(gameId, localOnly)}
        onOpenDemo={(gameId) => handleOpenDemo(gameId)}
      />

      <JoinRoomModal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        onJoinCode={(code) => mp.joinRoom(code)}
        onCreateLocal={() => handleHostGame('hide-and-seek', true)}
        nearbyRooms={mp.nearbyRooms}
        error={mp.error}
      />

      <LiveDemoModal
        open={demoState.open}
        initialGameId={demoState.gameId}
        onClose={() => setDemoState({ open: false })}
        onHostGame={(gameId, localOnly) => handleHostGame(gameId, localOnly)}
      />
    </div>
  );
}
