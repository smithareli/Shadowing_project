import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, Alert, ActivityIndicator } from "react-native";
import { useAuth } from "@/lib/auth-context";
import { ThemedView } from "./themed-view";
import { formatDay, formatTimeRange } from "@/lib/format-time";
import type { Recommendation } from "@/lib/recommendations";   // wherever you put the type and mapRec
import { useColorScheme } from 'react-native';
import { Colors } from '@/constants/theme';


type Props = {
    onChange:(data:any)=>void,
    backendUrl:string;
    rec:Recommendation;
};

export default function RecommendationCard({  rec, backendUrl, onChange }: Props) {

    const { userId }= useAuth();
    const [busy, setBusy] = useState<"accept" | "reject" | null>(null);
    const send = async (action: 'accept' |'reject') => {
                if (!userId) return Alert.alert("Error", "You need to be signed in.");
                setBusy(action);
                try {
                    const response = await fetch(`${backendUrl}/${action}-rec`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json", "X-User-id": userId },
                        body: JSON.stringify({id: rec.id}),
                        });
                        if (!response.ok) throw new Error(`HTTP ${response.status}`);
                        onChange(await response.json());
                    } catch (error) {
                        console.error("Error submitting recs:", error);
                        Alert.alert("Error", "Failed to submit recs. Please try again.");
                    } finally {
                        setBusy(null);
                    }
                    };
    
    return(
        <ThemedView style={styles.recContainer}>
            <Text style={[styles.recText, {fontWeight: 'bold', paddingBottom:10}]}>
                Move "{rec.taskName}"
            </Text>
            <Text style={[styles.recText, {paddingBottom:5}]}>
                {formatDay(rec.startTime)} · {formatTimeRange(rec.startTime, rec.endTime)}
            </Text>
            {rec.reason ? <Text style={styles.recReason}>{rec.reason}</Text> : null}

            <View style={styles.row}>
                <Pressable style={styles.implementButton} onPress={() => send("accept")} disabled={busy !== null}>
                    {busy === "accept" ? <ActivityIndicator /> : <Text style={styles.implementText}>Implement</Text>}
                </Pressable>
                <Pressable style={styles.ignoreButton} onPress={() => send("reject")} disabled={busy !== null}>
                    {busy === "reject" ? <ActivityIndicator /> : <Text style={styles.ignoreText}>Ignore</Text>}
                </Pressable>
            </View>
        </ThemedView>
    )
    
           

}
const styles = StyleSheet.create({
            recReason: { 
                fontSize: 13, 
                color: '#561532', 
                opacity: 0.8 
            },

            recContainer:{
                width:'100%',
                padding:20,
                backgroundColor:'#edc1bf',
                borderRadius:10,

            },
            recText:{
                fontSize:16,
                textAlign:'left',
                color:'#561532',
            },
            implementButton:{
                borderRadius:100,
                backgroundColor:'#FFFFFF',
                padding:10,
                justifyContent:'center',
                alignItems:'center',
                shadowColor: '#000000', 
                shadowOffset: { width: 0, height: 2 }, 
                shadowOpacity: 0.4, 
                shadowRadius: 4,
            },
            implementText:{
                color:'#561532',
                fontSize:14,
                textAlign:'center',

            },
            ignoreButton:{
                borderRadius:100,
                backgroundColor:'#1F092A',
                padding:10,
                justifyContent:'center',
                alignItems:'center',
                shadowColor: '#000000', 
                shadowOffset: { width: 0, height: 2 }, 
                shadowOpacity: 0.4, 
                shadowRadius: 4,
            },
            ignoreText:{
                color:'#FFFFFF',
                fontSize:14,
                textAlign:'center',

            },
            row:{
                paddingTop: 10,
                flexDirection:'row',
                gap: 10,
            }

        })